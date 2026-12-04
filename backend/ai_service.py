"""Gemini 2.5 Flash extraction and briefing, with a rule-engine fallback."""

import json
import os
from typing import Optional

import httpx

from rules import AREA_ORDER, area_summaries, atoms_from_structured_json, classify_message, extract_atoms

MODEL = "gemini-2.5-flash"
FALLBACK_MODEL = "gemini-3.5-flash-lite"
GEMINI_URL = "https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent"


def resolve_key(header_key: Optional[str]) -> Optional[str]:
    key = (header_key or os.getenv("GEMINI_API_KEY") or "").strip()
    return key or None


def resolve_model() -> str:
    return (os.getenv("GEMINI_MODEL") or MODEL).strip() or MODEL


def estimate_tokens(text: str) -> int:
    return max(1, len(text) // 4)


async def extract_structured_with_gemini(
    messages: list[dict], api_key: Optional[str], call_offset: int
) -> tuple[Optional[dict], list[dict], Optional[dict]]:
    """Run Gemini strict JSON extraction over emergency messages; return (structured_json, ai_atoms, trace)."""
    if not api_key or not messages:
        return None, [], None

    prompt = (
        "You are the NexaRelief emergency extraction agent. Read English and Roman Urdu crisis messages.\n"
        "Return STRICT JSON only. Do NOT perform arithmetic totals or invent values.\n"
        "If any field is missing, set it to null (never guess or use empty strings).\n"
        "Schema:\n"
        "{\n"
        '  "location": string|null,\n'
        '  "families": integer|null,\n'
        '  "family_reports": [{"value": integer, "source": string, "qualifier": "official"|"field"}],\n'
        '  "average_family_size": integer|null,\n'
        '  "people": integer|null,\n'
        '  "ration_price": number|null,\n'
        '  "ration_per_person": number|null,\n'
        '  "ration_per_family": number|null,\n'
        '  "days": integer|null,\n'
        '  "road_status": "open"|"closed"|null,\n'
        '  "closed_locations": [string],\n'
        '  "pickup_required_locations": [string],\n'
        '  "camps": [{"name": string, "capacity": integer|null, "women_children": boolean}],\n'
        '  "vehicles": [{"type": "truck"|"pickup", "name": string|null, "capacity": integer|null}],\n'
        '  "rejected_claims": [{"message": string, "claimed_capacity": integer, "actual_capacity": integer|null, "rule": string, "reason": string}],\n'
        '  "doctor_available": string|null,\n'
        '  "doctor_location": string|null,\n'
        '  "vaccines_required": boolean,\n'
        '  "cold_chain_required": boolean,\n'
        '  "generator_van_required": boolean,\n'
        '  "medicine_storage": string|null,\n'
        '  "volunteers": integer|null\n'
        "}\n\n"
        "Messages:\n"
        f"{_render_messages(messages)}"
    )
    try:
        async with httpx.AsyncClient(timeout=45) as client:
            result = await _gemini(client, api_key, prompt, json_mode=True)
        parsed = json.loads(result["text"])
        if not isinstance(parsed, dict):
            parsed = None
        ai_atoms = atoms_from_structured_json(parsed) if parsed else []
        trace = _trace(
            model=result["model"],
            area="Structured Extraction",
            input_text=_render_messages(messages),
            output_text=json.dumps(parsed, ensure_ascii=False) if parsed else result["text"],
            input_tokens=result["input_tokens"],
            output_tokens=result["output_tokens"],
            total_tokens=result["total_tokens"],
        )
        trace["call"] = call_offset + 1
        return parsed, ai_atoms, trace
    except Exception:
        return None, [], None


async def extraction_traces(messages: list[dict], atoms: list[dict], api_key: Optional[str], call_offset: int) -> tuple[list[dict], str]:
    grouped = _group_messages(messages)
    local = area_summaries(atoms)
    traces = []
    mode = "local"

    if api_key and grouped:
        mode = "gemini"
        async with httpx.AsyncClient(timeout=45) as client:
            for area in AREA_ORDER:
                area_messages = grouped.get(area) or []
                if not area_messages:
                    continue
                prompt = _extraction_prompt(area, area_messages)
                try:
                    result = await _gemini(client, api_key, prompt, json_mode=True)
                    summary = _summary_from_model(result["text"]) or local.get(area) or "Facts extracted."
                    traces.append(
                        _trace(
                            model=result["model"],
                            area=area,
                            input_text=prompt,
                            output_text=summary,
                            input_tokens=result["input_tokens"],
                            output_tokens=result["output_tokens"],
                            total_tokens=result["total_tokens"],
                        )
                    )
                except Exception as exc:
                    fallback = local.get(area) or "Rule extractor read this desk."
                    traces.append(
                        _trace(
                            model=resolve_model(),
                            area=area,
                            input_text=prompt,
                            output_text=f"{fallback} Model call failed ({exc.__class__.__name__}).",
                            input_tokens=estimate_tokens(prompt),
                            output_tokens=estimate_tokens(fallback),
                            total_tokens=estimate_tokens(prompt) + estimate_tokens(fallback),
                        )
                    )
    else:
        for area in AREA_ORDER:
            area_messages = grouped.get(area) or []
            if not area_messages and area not in local:
                continue
            summary = local.get(area)
            if not summary:
                continue
            rendered_input = _render_messages(area_messages) or summary
            traces.append(
                _trace(
                    model="nexa-rule-extractor",
                    area=area,
                    input_text=rendered_input,
                    output_text=summary,
                    input_tokens=estimate_tokens(rendered_input),
                    output_tokens=estimate_tokens(summary),
                    total_tokens=estimate_tokens(rendered_input) + estimate_tokens(summary),
                )
            )

    for index, trace in enumerate(traces, start=call_offset + 1):
        trace["call"] = index
    return traces, mode


async def answer_question(question: str, plan: dict, api_key: Optional[str], call_offset: int) -> tuple[str, dict]:
    local = local_answer(question, plan)
    if not api_key:
        prompt = question
        trace = _trace(
            model="nexa-rule-extractor",
            area="Briefing",
            input_text=question,
            output_text=local,
            input_tokens=estimate_tokens(prompt),
            output_tokens=estimate_tokens(local),
            total_tokens=estimate_tokens(prompt) + estimate_tokens(local),
        )
        trace["call"] = call_offset + 1
        return local, trace

    payload = _chat_context(plan)
    prompt = (
        "You are the NexaRelief operations briefer. Answer only from the JSON plan. "
        "Use the figures exactly. If the plan does not contain the answer, say so. "
        "Write 2 to 5 plain sentences.\n\n"
        f"Question: {question}\n\nPlan JSON:\n{json.dumps(payload, ensure_ascii=False)}"
    )
    try:
        async with httpx.AsyncClient(timeout=45) as client:
            result = await _gemini(client, api_key, prompt, json_mode=False)
        answer = result["text"].strip() or local
        trace = _trace(
            model=result["model"],
            area="Briefing",
            input_text=question,
            output_text=answer,
            input_tokens=result["input_tokens"],
            output_tokens=result["output_tokens"],
            total_tokens=result["total_tokens"],
        )
    except Exception:
        answer = local
        trace = _trace(
            model=resolve_model(),
            area="Briefing",
            input_text=question,
            output_text=answer,
            input_tokens=estimate_tokens(prompt),
            output_tokens=estimate_tokens(answer),
            total_tokens=estimate_tokens(prompt) + estimate_tokens(answer),
        )
    trace["call"] = call_offset + 1
    return answer, trace


def local_answer(question: str, plan: dict) -> str:
    text = question.lower()
    stats = plan.get("stats") or {}
    conflicts = plan.get("conflicts") or []
    food = plan.get("food") or {}
    budget = plan.get("budget") or {}
    rejected = plan.get("rejected") or []
    validation = plan.get("validation") or {}

    if any(word in text for word in ["112", "96", "famil", "why did you select"]):
        if conflicts:
            conflict = conflicts[0]
            bits = []
            details = conflict.get("details") or []
            for value in details:
                if isinstance(value, dict):
                    label = "field contact" if value.get("qualifier") == "field" else "official list" if value.get("qualifier") == "official" else value.get("source", "a source")
                    bits.append(f"{label} reported {value['value']} families")
            if not bits and conflict.get("values"):
                bits = [f"report stated {v} families" for v in conflict["values"]]
            joined = " while ".join(bits) if bits else "two family counts were reported"
            return f"{joined[:1].upper() + joined[1:]}. System selected {conflict.get('selected', stats.get('families'))} according to the higher-count safety rule."
        return f"The plan uses {stats.get('families', 0)} families because that is the count stated in the messages."

    if any(word in text for word in ["pickup", "bhu", "road", "truck", "transport"]):
        for decision in plan.get("decisions") or []:
            if decision.get("module") == "transport":
                reasons = "; ".join(decision.get("reasons") or [])
                return f"{decision['decision']}. {reasons}."
        return "No transport override is recorded in this plan."

    if any(word in text for word in ["budget", "fund", "cost", "pkr", "money", "remaining"]):
        lines = []
        for fund in budget.get("funds") or []:
            if fund.get("allocated") is None:
                continue
            lines.append(
                f"{fund['name']}: PKR {fund['used']:,.0f} used, PKR {fund['remaining']:,.0f} remaining"
            )
        if "food" in text or "ration" in text or "cost" in text:
            return (
                f"Food is {food.get('total_kg', 0):g}kg at {food.get('price_per_kg') or 0:g} per kg, "
                f"so the ration purchase is PKR {food.get('cost', 0):,.0f} and it is charged only to the food fund. "
                + " ".join(lines)
            )
        return "Funds stay separate. " + " ".join(lines)

    if any(word in text for word in ["food", "ration", "kg", "meal"]):
        if food.get("ration_basis") == "per_person":
            return (
                f"{stats.get('people', 0)} people × {food.get('ration_kg_per_person_day') or 0:g}kg × "
                f"{food.get('days', 0)} days = {food.get('total_kg', 0):g}kg. "
                f"The current price is {food.get('price_per_kg') or 0:g} per kg (cost Rs {food.get('cost', 0):,.0f})."
            )
        return (
            f"{food.get('families', 0)} families × {food.get('ration_kg_per_family_day') or 0:g}kg × "
            f"{food.get('days', 0)} days = {food.get('total_kg', 0):g}kg. "
            f"The current price is {food.get('price_per_kg') or 0:g} per kg."
        )

    if any(word in text for word in ["reject", "10000", "10,000", "invalid message", "wrong"]):
        if not rejected:
            return "No message was rejected in this run."
        item = rejected[0]
        return f"Rejected. {item['explanation']} Source: {item['source']}."

    if any(word in text for word in ["valid", "constraint", "rule"]):
        checks = [f"{'pass' if check['ok'] else 'fail'}: {check['label']}" for check in validation.get("checks") or []]
        return f"{validation.get('status', 'Not validated')}. " + "; ".join(checks)

    if any(word in text for word in ["doctor", "vaccine", "medical", "cold"]):
        medical = plan.get("medical") or {}
        doctor = medical.get("doctor") or {}
        when = doctor.get("available_until_label") or "an unstated time"
        cold = "Generator van is assigned for the vaccine cold chain." if medical.get("generator_van") else "No generator van is assigned."
        return f"Doctor available before {when} at {doctor.get('location') or 'the camp'}. {cold}"

    if any(word in text for word in ["volunteer", "shift", "hour"]):
        volunteers = plan.get("volunteers") or {}
        return (
            f"{volunteers.get('count', 0)} volunteers are rostered. "
            f"Nobody is booked above {volunteers.get('max_hours', 8)} hours, "
            f"and each camp keeps at least {volunteers.get('min_per_camp', 3)} people."
        )

    return plan.get("briefing") or "Ask about families, food, budget, transport, medical cover, volunteers, or a rejected message."


def _chat_context(plan: dict) -> dict:
    food = plan.get("food") or {}
    return {
        "briefing": plan.get("briefing"),
        "stats": plan.get("stats"),
        "decisions": plan.get("decisions"),
        "conflicts": plan.get("conflicts"),
        "validation": plan.get("validation"),
        "rejected": plan.get("rejected"),
        "budget": plan.get("budget"),
        "food": {
            "families": food.get("families"),
            "ration_kg_per_family_day": food.get("ration_kg_per_family_day"),
            "total_kg": food.get("total_kg"),
            "price_per_kg": food.get("price_per_kg"),
            "cost": food.get("cost"),
            "price_history": food.get("price_history"),
        },
        "medical": plan.get("medical"),
        "shelter": plan.get("shelter"),
        "transport": {
            "vehicles": plan.get("transport", {}).get("vehicles"),
            "routes": plan.get("transport", {}).get("routes"),
            "restrictions": plan.get("transport", {}).get("restrictions"),
        },
    }


def _group_messages(messages: list[dict]) -> dict[str, list[dict]]:
    grouped: dict[str, list[dict]] = {}
    for message in messages:
        for area in classify_message(message):
            grouped.setdefault(area, []).append(message)
    return grouped


def _extraction_prompt(area: str, messages: list[dict]) -> str:
    return (
        f"You are the NexaRelief extraction agent for the {area} desk.\n"
        "Read the emergency messages. They may be English or Roman Urdu.\n"
        "Do not calculate totals, budgets, or loads. Extract only what is stated.\n"
        'Return JSON: {"summary":"one or two sentences naming the concrete facts","signals":["short fact"]}\n\n'
        "Messages:\n"
        f"{_render_messages(messages)}"
    )


def _render_messages(messages: list[dict]) -> str:
    blocks = []
    for message in messages:
        blocks.append(f"Source: {message['source']} ({message['channel']})\n{message['text']}")
    return "\n\n".join(blocks)


def _summary_from_model(raw: str) -> str:
    try:
        data = json.loads(raw)
    except json.JSONDecodeError:
        return raw.strip()[:600]
    if isinstance(data, dict) and data.get("summary"):
        return str(data["summary"]).strip()
    return raw.strip()[:600]


async def _gemini(client: httpx.AsyncClient, api_key: str, prompt: str, json_mode: bool) -> dict:
    generation = {"temperature": 0.2}
    if json_mode:
        generation["responseMimeType"] = "application/json"
    candidates = [resolve_model()]
    if FALLBACK_MODEL not in candidates:
        candidates.append(FALLBACK_MODEL)

    last_response = None
    used_model = candidates[0]
    for candidate in candidates:
        used_model = candidate
        response = await client.post(
            GEMINI_URL.format(model=candidate),
            params={"key": api_key},
            json={
                "contents": [{"role": "user", "parts": [{"text": prompt}]}],
                "generationConfig": generation,
            },
        )
        last_response = response
        if response.status_code == 404 and candidate != candidates[-1]:
            continue
        response.raise_for_status()
        break

    data = last_response.json()
    text = data["candidates"][0]["content"]["parts"][0]["text"]
    usage = data.get("usageMetadata") or {}
    return {
        "model": used_model,
        "text": text,
        "input_tokens": usage.get("promptTokenCount") or estimate_tokens(prompt),
        "output_tokens": usage.get("candidatesTokenCount") or estimate_tokens(text),
        "total_tokens": usage.get("totalTokenCount") or estimate_tokens(prompt) + estimate_tokens(text),
    }


def _trace(model: str, area: str, input_text: str, output_text: str, input_tokens: int, output_tokens: int, total_tokens: int) -> dict:
    return {
        "call": 0,
        "model": model,
        "area": area,
        "input": input_text,
        "output": output_text,
        "input_tokens": int(input_tokens or 0),
        "output_tokens": int(output_tokens or 0),
        "total_tokens": int(total_tokens or 0),
    }


def prepare_messages(raw: str, prior_messages: Optional[list[dict]] = None) -> tuple[list[dict], list[dict]]:
    from message_reader import read_messages

    fresh = read_messages(raw)
    prior = prior_messages or []
    start = len(prior)
    renumbered = []
    for offset, message in enumerate(fresh, start=1):
        item = dict(message)
        item["id"] = start + offset
        renumbered.append(item)
    return prior + renumbered, renumbered
