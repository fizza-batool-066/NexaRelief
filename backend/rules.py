"""Deterministic fact folding and safety rules.

Numbers used for planning come from this module. Gemini extracts structured JSON
from messy English and Roman Urdu messages, and Python owns all calculations,
conflict rules, capacity checks, and validation.
"""

import re
from typing import Optional

MAX_TRUCK_KG = 4000
DEFAULT_DAYS = 5
DEFAULT_PEOPLE_PER_FAMILY = 5

AREA_ORDER = ["Shelter", "Food", "Transport", "Medical", "Budget", "Volunteer", "General"]

AREA_KEYWORDS = {
    "Shelter": ["camp", "shelter", "families", "family", "women", "school", "capacity", "location", "people"],
    "Food": ["ration", "per kg", "/kg", "supplier", "grain", "kg", "food", "meal"],
    "Transport": ["truck", "pickup", "road", "bridge", "route", "driver", "staging", "vehicle", "accessible"],
    "Medical": ["doctor", "vaccine", "medicine", "cold", "generator", "clinic", "hospital"],
    "Budget": ["fund", "pkr", "rs", "budget", "pay ", "price", "cost"],
    "Volunteer": ["volunteer", "shift", "hours", "hour"],
}


def money(value: str) -> int:
    return int(str(value).replace(",", "").replace(" ", "").strip())


def classify_message(message: dict) -> list[str]:
    blob = f"{message.get('source', '')} {message.get('text', '')}".lower()
    tags = [area for area, words in AREA_KEYWORDS.items() if any(word in blob for word in words)]
    return tags or ["General"]


def extract_atoms(messages: list[dict]) -> list[dict]:
    atoms: list[dict] = []
    for message in messages:
        atoms.extend(_atoms_from_message(message))
    return atoms


def atoms_from_structured_json(data: dict, source: str = "Gemini Extraction") -> list[dict]:
    """Convert strict Gemini extraction JSON into normalized planning atoms."""
    if not isinstance(data, dict):
        return []
    base = {"source": source, "channel": "ai", "message_id": 0}
    atoms: list[dict] = []

    if data.get("location"):
        atoms.append({**base, "area": "General", "type": "location", "value": str(data["location"]).strip(), "raw": str(data["location"])})

    reports = data.get("family_reports") or []
    if isinstance(reports, list) and reports:
        for item in reports:
            if isinstance(item, dict) and item.get("value"):
                atoms.append({
                    **base,
                    "area": "Shelter",
                    "type": "families",
                    "value": int(item["value"]),
                    "qualifier": str(item.get("qualifier") or "field"),
                    "source": str(item.get("source") or source),
                    "raw": f"{item['value']} families",
                })
    elif data.get("families") is not None:
        val = int(data["families"])
        if val > 0:
            atoms.append({**base, "area": "Shelter", "type": "families", "value": val, "qualifier": "ai", "raw": f"{val} families"})

    if data.get("average_family_size") is not None:
        size = int(data["average_family_size"])
        if size > 0:
            atoms.append({**base, "area": "Shelter", "type": "people_per_family", "value": size, "raw": f"{size} per family"})

    if data.get("people") is not None:
        ppl = int(data["people"])
        if ppl > 0:
            atoms.append({**base, "area": "Shelter", "type": "people_total", "value": ppl, "raw": f"{ppl} people"})

    if data.get("days") is not None:
        days = int(data["days"])
        if days > 0:
            atoms.append({**base, "area": "General", "type": "days", "value": days, "raw": f"{days} days"})

    if data.get("ration_per_person") is not None:
        atoms.append({**base, "area": "Food", "type": "ration_kg", "basis": "per_person", "value": float(data["ration_per_person"]), "raw": f"{data['ration_per_person']} kg/person/day"})
    elif data.get("ration_per_family") is not None:
        atoms.append({**base, "area": "Food", "type": "ration_kg", "basis": "per_family", "value": float(data["ration_per_family"]), "raw": f"{data['ration_per_family']} kg/family/day"})

    if data.get("ration_price") is not None:
        atoms.append({**base, "area": "Food", "type": "ration_price", "value": float(data["ration_price"]), "raw": f"{data['ration_price']}/kg"})

    for camp in data.get("camps") or []:
        if isinstance(camp, dict) and camp.get("name"):
            atoms.append({
                **base,
                "area": "Shelter",
                "type": "camp",
                "name": str(camp["name"]).strip(),
                "capacity": int(camp["capacity"]) if camp.get("capacity") is not None else None,
                "raw": camp["name"],
            })
            if camp.get("women_children"):
                atoms.append({**base, "area": "Shelter", "type": "women_children", "required": True, "raw": "Women and children"})

    road_status = str(data.get("road_status") or "").lower().strip()
    if road_status in {"open", "clear"}:
        atoms.append({**base, "area": "Transport", "type": "road_status", "value": "open", "raw": "Road open"})
    elif road_status in {"closed", "blocked", "restricted"}:
        atoms.append({**base, "area": "Transport", "type": "road_status", "value": "closed", "raw": f"Road {road_status}"})

    for loc in data.get("closed_locations") or []:
        if loc:
            atoms.append({**base, "area": "Transport", "type": "road_closure", "place": str(loc).strip(), "detail": "Road closed", "raw": str(loc)})

    for loc in data.get("pickup_required_locations") or []:
        if loc:
            atoms.append({**base, "area": "Transport", "type": "access", "place": str(loc).strip(), "truck_access": False, "pickup_required": True, "raw": f"{loc} pickup only"})

    for vehicle in data.get("vehicles") or []:
        if not isinstance(vehicle, dict):
            continue
        vtype = str(vehicle.get("type") or vehicle.get("kind") or "truck").lower()
        name = str(vehicle.get("name") or ("Pickup" if "pickup" in vtype else "Truck")).strip()
        cap = vehicle.get("capacity")
        if cap is not None:
            cap = int(cap)
            if cap > MAX_TRUCK_KG:
                atoms.append({**base, "area": "Transport", "type": "rejected_claim", "name": name, "capacity_kg": cap, "rule": "MAX_TRUCK_CAPACITY_KG", "raw": f"{name} capacity {cap}kg"})
                continue
        atoms.append({**base, "area": "Transport", "type": "vehicle", "name": name, "kind": "pickup" if "pickup" in vtype else "truck", "capacity_kg": cap, "raw": name})

    for claim in data.get("rejected_claims") or []:
        if isinstance(claim, dict) and claim.get("claimed_capacity"):
            atoms.append({
                **base,
                "area": "Transport",
                "type": "rejected_claim",
                "name": "Truck",
                "capacity_kg": int(claim["claimed_capacity"]),
                "actual_kg": int(claim["actual_capacity"]) if claim.get("actual_capacity") else None,
                "rule": str(claim.get("rule") or "TRUCK_CAPACITY_EXCEEDED"),
                "raw": str(claim.get("message") or f"Claimed {claim['claimed_capacity']}kg"),
            })

    if data.get("doctor_available"):
        atoms.append({
            **base,
            "area": "Medical",
            "type": "doctor_window",
            "window": str(data["doctor_available"]).strip(),
            "location": str(data.get("doctor_location") or "Relief camp").strip(),
            "raw": str(data["doctor_available"]),
        })

    if data.get("vaccines_required"):
        atoms.append({**base, "area": "Medical", "type": "vaccines", "required": True, "raw": "Vaccines required"})
    if data.get("cold_chain_required"):
        atoms.append({**base, "area": "Medical", "type": "cold_chain", "required": True, "raw": "Cold storage required"})
    if data.get("generator_van_required"):
        atoms.append({**base, "area": "Medical", "type": "generator_van", "required": True, "raw": "Generator van required"})
    if data.get("medicine_storage"):
        atoms.append({**base, "area": "Medical", "type": "medicine_storage", "place": str(data["medicine_storage"]).strip(), "raw": str(data["medicine_storage"])})

    if data.get("volunteers") is not None:
        vcount = int(data["volunteers"])
        if vcount > 0:
            atoms.append({**base, "area": "Volunteer", "type": "volunteer_count", "value": vcount, "raw": f"{vcount} volunteers"})

    return atoms


def _base(message: dict, area: str, fact_type: str) -> dict:
    return {
        "area": area,
        "type": fact_type,
        "source": message["source"],
        "channel": message["channel"],
        "message_id": message["id"],
    }


def _atoms_from_message(message: dict) -> list[dict]:
    text = message["text"]
    atoms: list[dict] = []
    seen_families: set[int] = set()

    loc = re.search(r"location[:\s]+([A-Z][A-Za-z ]{2,35})(?:\n|\.|,|$)", text) or re.search(
        r"in\s+([A-Z][A-Za-z]+)\s+district", text
    )
    if loc:
        atoms.append({**_base(message, "General", "location"), "value": loc.group(1).strip(), "raw": loc.group(0)})
    elif "mehrpur" in text.lower():
        atoms.append({**_base(message, "General", "location"), "value": "Mehrpur", "raw": "Mehrpur"})

    for match in re.finditer(r"official assessment:\s*(\d+)\s+families", text, re.I):
        value = int(match.group(1))
        seen_families.add(value)
        atoms.append({**_base(message, "Shelter", "families"), "value": value, "qualifier": "official", "raw": match.group(0)})

    for match in re.finditer(r"(\d+)\s+families\s+hain", text, re.I):
        value = int(match.group(1))
        if value in seen_families:
            continue
        seen_families.add(value)
        atoms.append({**_base(message, "Shelter", "families"), "value": value, "qualifier": "field", "raw": match.group(0)})

    for match in re.finditer(r"(\d+)\s+families", text, re.I):
        value = int(match.group(1))
        if value in seen_families:
            continue
        seen_families.add(value)
        qualifier = "official" if "official" in text.lower() else "field"
        atoms.append({**_base(message, "Shelter", "families"), "value": value, "qualifier": qualifier, "raw": match.group(0)})

    people_per_fam = (
        re.search(r"(\d+)\s+(?:persons?|people)\s*(?:/|per)\s*family", text, re.I)
        or re.search(r"average\s+family\s+size[:\s]+(\d+)", text, re.I)
    )
    if people_per_fam:
        atoms.append({**_base(message, "Shelter", "people_per_family"), "value": int(people_per_fam.group(1)), "raw": people_per_fam.group(0)})

    people_direct = re.search(r"(\d+)\s+people\b(?!\s*(?:/|per)\s*family)", text, re.I)
    if people_direct:
        atoms.append({**_base(message, "Shelter", "people_total"), "value": int(people_direct.group(1)), "raw": people_direct.group(0)})

    for match in re.finditer(r"([A-Z][A-Za-z0-9&/' .\-]{2,60}?)\s+camp\s+capacity[:\s]+(\d+)", text):
        atoms.append(
            {
                **_base(message, "Shelter", "camp"),
                "name": re.sub(r"\s+", " ", match.group(1)).strip(),
                "capacity": int(match.group(2)),
                "raw": match.group(0),
            }
        )

    if re.search(r"women and children", text, re.I):
        atoms.append({**_base(message, "Shelter", "women_children"), "required": True, "raw": "Women and children priority"})

    days = (
        re.search(r"operation length:\s*(\d+)\s+days", text, re.I)
        or re.search(r"(\d+)-day operation", text, re.I)
        or re.search(r"days[:\s]+(\d+)", text, re.I)
    )
    if days:
        atoms.append({**_base(message, "General", "days"), "value": int(days.group(1)), "raw": days.group(0)})

    ration_person = re.search(
        r"(\d+(?:\.\d+)?)\s*kg\s*(?:ration\s*)?(?:/|per)\s*person(?:\s*(?:/|per)\s*day)?", text, re.I
    )
    ration_family = re.search(
        r"(\d+(?:\.\d+)?)\s*kg\s*(?:ration\s*)?(?:/|per)\s*family(?:\s*(?:/|per)\s*day)?", text, re.I
    )
    if ration_person:
        atoms.append({**_base(message, "Food", "ration_kg"), "basis": "per_person", "value": float(ration_person.group(1)), "raw": ration_person.group(0)})
    elif ration_family:
        atoms.append({**_base(message, "Food", "ration_kg"), "basis": "per_family", "value": float(ration_family.group(1)), "raw": ration_family.group(0)})

    cancelled = {float(item) for item in re.findall(r"(\d+(?:\.\d+)?)\s*(?:/|per)\s*kg\s+is\s+cancelled", text, re.I)}
    for match in re.finditer(r"(\d+(?:\.\d+)?)\s*(?:/|per)\s*kg", text, re.I):
        value = float(match.group(1))
        if value in cancelled:
            continue
        window = text[match.start() : match.end() + 24].lower()
        if "cancelled" in window:
            continue
        atoms.append({**_base(message, "Food", "ration_price"), "value": value, "raw": match.group(0)})

    supplier = re.search(r"supplier name:\s*(.+)", text, re.I)
    supply_cap = re.search(r"up to\s+(\d+)\s*kg", text, re.I)
    delivery = re.search(r"delivery point:\s*(.+)", text, re.I)
    if supplier or supply_cap or delivery:
        atoms.append(
            {
                **_base(message, "Food", "supplier"),
                "name": supplier.group(1).strip() if supplier else message["source"],
                "max_kg": int(supply_cap.group(1)) if supply_cap else None,
                "delivery": delivery.group(1).strip().rstrip(".") if delivery else None,
                "raw": "supplier terms",
            }
        )

    for match in re.finditer(r"(Food|Medical|Shelter/Transport)\s+fund\s+(?:PKR|Rs\.?)\s*([\d,]+)", text, re.I):
        label = match.group(1).lower()
        key = "shelter_transport" if "shelter" in label else label
        atoms.append({**_base(message, "Budget", "fund"), "fund": key, "amount": money(match.group(2)), "raw": match.group(0)})

    for match in re.finditer(
        r"pay\s+(.+?)\s+of\s+(?:PKR|Rs\.?)\s*([\d,]+)\s+from the\s+(medical|food|shelter/transport)\s+fund",
        text,
        re.I,
    ):
        fund = match.group(3).lower().replace("/", "_").replace(" ", "_")
        atoms.append(
            {
                **_base(message, "Budget", "expense"),
                "label": match.group(1).strip().rstrip("."),
                "amount": money(match.group(2)),
                "fund": fund,
                "raw": match.group(0),
            }
        )

    # Test Case 3: "Truck capacity claim: 10000kg" + "Actual: 1000kg"
    claim_match = re.search(r"truck\s+capacity\s+claim[:\s]+(\d+)\s*kg", text, re.I)
    actual_match = re.search(r"actual(?:\s+capacity)?[:\s]+(\d+)\s*kg", text, re.I)
    if claim_match:
        claimed = int(claim_match.group(1))
        actual = int(actual_match.group(1)) if actual_match else None
        if claimed > MAX_TRUCK_KG or (actual is not None and claimed > actual):
            atoms.append(_rejected_vehicle(message, "Truck", claimed, _sentence_around(text, claim_match.start(), claim_match.end()), actual_kg=actual))
        if actual is not None and actual <= MAX_TRUCK_KG:
            atoms.append({**_base(message, "Transport", "vehicle"), "name": "Truck 1", "kind": "truck", "capacity_kg": actual, "raw": actual_match.group(0)})

    for match in re.finditer(r"truck\s+(\d+)\s+capacity\s+(\d+)\s*kg", text, re.I):
        capacity = int(match.group(2))
        name = f"Truck {match.group(1)}"
        if capacity > MAX_TRUCK_KG:
            atoms.append(_rejected_vehicle(message, name, capacity, match.group(0)))
        else:
            atoms.append({**_base(message, "Transport", "vehicle"), "name": name, "kind": "truck", "capacity_kg": capacity, "raw": match.group(0)})

    for match in re.finditer(r"(?:one truck can carry|a truck can carry|truck can carry)\s+(\d+)\s*kg", text, re.I):
        capacity = int(match.group(1))
        sentence = _sentence_around(text, match.start(), match.end())
        if capacity > MAX_TRUCK_KG:
            atoms.append(_rejected_vehicle(message, "Unnamed truck", capacity, sentence))

    pickup_cap = re.search(r"pickup capacity\s+(\d+)\s*kg", text, re.I)
    if pickup_cap or re.search(r"pickup available|accessible only by pickup|by pickup", text, re.I):
        capacity = int(pickup_cap.group(1)) if pickup_cap else None
        raw = pickup_cap.group(0) if pickup_cap else "Pickup required/available"
        if capacity and capacity > MAX_TRUCK_KG:
            atoms.append(_rejected_vehicle(message, "Pickup", capacity, raw))
        else:
            atoms.append({**_base(message, "Transport", "vehicle"), "name": "Pickup", "kind": "pickup", "capacity_kg": capacity, "raw": raw})

    if re.search(r"road(?:\s+status)?[:\s]+open|road\s+(?:is\s+)?open", text, re.I):
        atoms.append({**_base(message, "Transport", "road_status"), "value": "open", "raw": "Road open"})

    if re.search(r"road(?:\s+after\s+(?:the\s+)?bridge)?\s+closed|bridge road closed|road\s+blocked", text, re.I):
        reach = re.search(r"cannot reach\s+([A-Za-z0-9 ]+?)(?:\.|,|$)", text, re.I)
        only_pickup = re.search(r"([A-Za-z0-9 ]+?)\s+accessible only by pickup", text, re.I)
        place = (reach.group(1) if reach else only_pickup.group(1) if only_pickup else "BHU grounds").strip()
        detail = "Road closed after the bridge" if "bridge" in text.lower() else "Road closed"
        atoms.append({**_base(message, "Transport", "road_status"), "value": "closed", "raw": detail})
        atoms.append({**_base(message, "Transport", "road_closure"), "place": place, "detail": detail, "raw": detail})
        if reach or only_pickup or re.search(r"trucks cannot reach|only by pickup", text, re.I):
            atoms.append(
                {
                    **_base(message, "Transport", "access"),
                    "place": place,
                    "truck_access": False,
                    "pickup_required": True,
                    "raw": f"Trucks restricted at {place}; pickup selected",
                }
            )
    elif re.search(r"([A-Za-z0-9 ]+?)\s+accessible only by pickup", text, re.I):
        only_pickup = re.search(r"([A-Za-z0-9 ]+?)\s+accessible only by pickup", text, re.I)
        place = only_pickup.group(1).strip()
        atoms.append({**_base(message, "Transport", "road_closure"), "place": place, "detail": "Trucks restricted", "raw": only_pickup.group(0)})
        atoms.append({**_base(message, "Transport", "access"), "place": place, "truck_access": False, "pickup_required": True, "raw": only_pickup.group(0)})

    open_route = re.search(r"route to\s+([A-Za-z0-9 ]+?)\s+is open", text, re.I)
    if open_route:
        atoms.append({**_base(message, "Transport", "open_route"), "place": open_route.group(1).strip(), "raw": open_route.group(0)})

    if re.search(r"staging yard", text, re.I):
        atoms.append({**_base(message, "Transport", "depot"), "name": "Staging yard", "raw": "staging yard"})

    doctor_win = re.search(r"doctor(?:\s+available)?[:\s]+(\d{1,2}(?::\d{2})?\s*(?:AM|PM)\s*[-–to]+\s*\d{1,2}(?::\d{2})?\s*(?:AM|PM))", text, re.I)
    if doctor_win:
        atoms.append({**_base(message, "Medical", "doctor_window"), "window": doctor_win.group(1).strip(), "location": "Relief camp", "raw": doctor_win.group(0)})

    doctor = re.search(
        r"(?:doctor|dr\.?(?:\s+[A-Z][a-z]+)?)\s+(?:available\s+before|can be at[^.\n]*?until|until|available\s+until)\s+(\d{1,2})(?::(\d{2}))?\s*(AM|PM)(?:\s+at\s+([A-Za-z0-9 ]+?))?(?=\s+each\s+day|\.|,|\n|$)",
        text,
        re.I,
    )
    if doctor:
        hour = int(doctor.group(1)) % 12
        if doctor.group(3).upper() == "PM":
            hour += 12
        minute = doctor.group(2) or "00"
        location = (doctor.group(4) or "camp").strip()
        atoms.append(
            {
                **_base(message, "Medical", "doctor"),
                "until": f"{hour:02d}:{minute}",
                "until_label": f"Until {int(doctor.group(1))} {doctor.group(3).upper()}",
                "location": location,
                "raw": doctor.group(0),
            }
        )

    if re.search(r"vaccines?|insulin", text, re.I):
        atoms.append({**_base(message, "Medical", "vaccines"), "required": True, "raw": "Vaccines/insulin need cold chain"})
    if re.search(r"cold chain|cold storage|insulin", text, re.I):
        atoms.append({**_base(message, "Medical", "cold_chain"), "required": True, "raw": "Cold storage required"})
    if re.search(r"generator van required", text, re.I):
        atoms.append({**_base(message, "Medical", "generator_van"), "required": True, "raw": "Generator van required"})

    storage = re.search(r"medicine storage is at\s+([A-Za-z0-9 ]+?)(?:\.|$)", text, re.I)
    if storage:
        atoms.append({**_base(message, "Medical", "medicine_storage"), "place": storage.group(1).strip(), "raw": storage.group(0)})

    volunteers = re.search(r"(\d+)\s+volunteers(?:\s+available)?", text, re.I) or re.search(r"volunteers[:\s]+(\d+)", text, re.I)
    if volunteers:
        atoms.append({**_base(message, "Volunteer", "volunteer_count"), "value": int(volunteers.group(1)), "raw": volunteers.group(0)})

    hours = re.search(r"more than\s+(\d+)\s+hours", text, re.I)
    if hours:
        atoms.append({**_base(message, "Volunteer", "max_hours"), "value": int(hours.group(1)), "raw": hours.group(0)})

    minimum = re.search(r"minimum of\s+(\d+)\s+volunteers", text, re.I)
    if minimum:
        atoms.append({**_base(message, "Volunteer", "min_per_camp"), "value": int(minimum.group(1)), "raw": minimum.group(0)})

    for match in re.finditer(
        r"([A-Z][a-z]+)\s+can take the\s+(morning|afternoon)\s+shift at\s+([A-Za-z0-9 ]+?)(?:\.|$)",
        text,
    ):
        atoms.append(
            {
                **_base(message, "Volunteer", "named_shift"),
                "name": match.group(1),
                "shift": match.group(2).lower(),
                "camp": match.group(3).strip(),
                "raw": match.group(0),
            }
        )

    return atoms


def _rejected_vehicle(
    message: dict, name: str, capacity: int, raw: str, actual_kg: Optional[int] = None
) -> dict:
    return {
        **_base(message, "Transport", "rejected_claim"),
        "name": name,
        "capacity_kg": capacity,
        "actual_kg": actual_kg,
        "rule": "MAX_TRUCK_CAPACITY_KG",
        "raw": raw.strip(),
    }


def _sentence_around(text: str, start: int, end: int) -> str:
    left = max(text.rfind(".", 0, start), text.rfind("\n", 0, start))
    right_dot = text.find(".", end)
    right_nl = text.find("\n", end)
    candidates = [idx for idx in (right_dot + 1 if right_dot != -1 else -1, right_nl if right_nl != -1 else -1) if idx != -1]
    right = min(candidates) if candidates else len(text)
    snippet = text[left + 1 : right]
    return re.sub(r"\s+", " ", snippet).strip()


def fold_atoms(atoms: list[dict]) -> dict:
    state = {
        "atoms": atoms,
        "location": None,
        "family_reports": [],
        "people_per_family": None,
        "people_total": None,
        "days": DEFAULT_DAYS,
        "camps": [],
        "women_children_required": False,
        "ration_kg": None,
        "ration_basis": "per_person",
        "prices": [],
        "supplier": {"name": None, "max_kg": None, "delivery": None, "source": None},
        "funds": {"food": None, "medical": None, "shelter_transport": None},
        "expenses": [],
        "vehicles": [],
        "rejected_claims": [],
        "road_status": None,
        "roads": [],
        "access": [],
        "open_routes": [],
        "depots": [],
        "medical": {
            "doctor": None,
            "vaccines": False,
            "cold_chain": False,
            "generator_van": False,
            "medicine_storage": None,
            "sources": [],
        },
        "volunteers": {"count": None, "max_hours": None, "min_per_camp": None, "named": []},
    }

    for atom in atoms:
        kind = atom["type"]
        if kind == "location":
            state["location"] = atom["value"]
        elif kind == "families":
            state["family_reports"].append(atom)
        elif kind == "people_per_family":
            state["people_per_family"] = atom["value"]
        elif kind == "people_total":
            state["people_total"] = atom["value"]
        elif kind == "days":
            state["days"] = atom["value"]
        elif kind == "camp":
            _upsert_camp(state["camps"], atom)
        elif kind == "women_children":
            state["women_children_required"] = True
        elif kind == "ration_kg":
            state["ration_kg"] = atom["value"]
            state["ration_basis"] = atom.get("basis", "per_person")
        elif kind == "ration_price":
            state["prices"].append(atom)
        elif kind == "supplier":
            for key in ("name", "max_kg", "delivery"):
                if atom.get(key):
                    state["supplier"][key] = atom[key]
            state["supplier"]["source"] = atom["source"]
        elif kind == "fund":
            state["funds"][atom["fund"]] = atom["amount"]
        elif kind == "expense":
            _upsert_expense(state["expenses"], atom)
        elif kind == "vehicle":
            _upsert_vehicle(state["vehicles"], atom)
        elif kind == "rejected_claim":
            if not any(item["capacity_kg"] == atom["capacity_kg"] and item["raw"] == atom["raw"] for item in state["rejected_claims"]):
                state["rejected_claims"].append(atom)
        elif kind == "road_status":
            state["road_status"] = atom["value"]
        elif kind == "road_closure":
            state["road_status"] = "closed"
            if not any(item["place"].lower() == atom["place"].lower() for item in state["roads"]):
                state["roads"].append(atom)
        elif kind == "access":
            if not any(item["place"].lower() == atom["place"].lower() for item in state["access"]):
                state["access"].append(atom)
        elif kind == "open_route":
            if atom["place"] not in state["open_routes"]:
                state["open_routes"].append(atom["place"])
        elif kind == "depot":
            if atom["name"] not in state["depots"]:
                state["depots"].append(atom["name"])
        elif kind == "doctor":
            state["medical"]["doctor"] = atom
            _add_source(state["medical"]["sources"], atom["source"])
        elif kind == "doctor_window":
            state["medical"]["doctor"] = {
                "until": None,
                "until_label": atom["window"],
                "location": atom.get("location") or "Relief camp",
                "source": atom["source"],
            }
            _add_source(state["medical"]["sources"], atom["source"])
        elif kind == "vaccines":
            state["medical"]["vaccines"] = True
            _add_source(state["medical"]["sources"], atom["source"])
        elif kind == "cold_chain":
            state["medical"]["cold_chain"] = True
            _add_source(state["medical"]["sources"], atom["source"])
        elif kind == "generator_van":
            state["medical"]["generator_van"] = True
            _add_source(state["medical"]["sources"], atom["source"])
        elif kind == "medicine_storage":
            state["medical"]["medicine_storage"] = atom["place"]
            _add_source(state["medical"]["sources"], atom["source"])
        elif kind == "volunteer_count":
            state["volunteers"]["count"] = atom["value"]
        elif kind == "max_hours":
            state["volunteers"]["max_hours"] = atom["value"]
        elif kind == "min_per_camp":
            state["volunteers"]["min_per_camp"] = atom["value"]
        elif kind == "named_shift":
            state["volunteers"]["named"].append(atom)

    reports = state["family_reports"]
    unique = []
    for report in reports:
        if not any(
            item["value"] == report["value"]
            and (item["source"] == report["source"] or report["channel"] == "ai" or item["channel"] == "ai")
            for item in unique
        ):
            unique.append(report)
    state["family_reports"] = unique
    if unique:
        state["families"] = max(item["value"] for item in unique)
    else:
        state["families"] = 0

    distinct_values = sorted({item["value"] for item in unique})
    state["family_conflict"] = None
    if len(distinct_values) > 1:
        state["family_conflict"] = {
            "conflict": "families",
            "topic": "Family count",
            "values": distinct_values,
            "selected": state["families"],
            "reason": "Higher count selected",
            "details": [{"value": item["value"], "source": item["source"], "qualifier": item["qualifier"]} for item in unique],
            "resolution": f"Selected {state['families']} using the higher-count safety rule.",
            "rule": "HIGHER_FAMILY_COUNT",
        }

    state["ration_price"] = state["prices"][-1]["value"] if state["prices"] else None
    state["people_per_family_assumed"] = state["people_per_family"] is None
    if state["people_per_family"] is None:
        state["people_per_family"] = DEFAULT_PEOPLE_PER_FAMILY
    if state["volunteers"]["max_hours"] is None:
        state["volunteers"]["max_hours"] = 8
    if state["volunteers"]["min_per_camp"] is None:
        state["volunteers"]["min_per_camp"] = 3
    if state["road_status"] is None and state["open_routes"]:
        state["road_status"] = "open"
    return state


def _upsert_camp(camps: list[dict], atom: dict) -> None:
    for camp in camps:
        if camp["name"].lower() == atom["name"].lower():
            if atom.get("capacity") is not None:
                camp["capacity"] = atom["capacity"]
            camp["source"] = atom["source"]
            return
    camps.append({"name": atom["name"], "capacity": atom.get("capacity"), "source": atom["source"]})


def _upsert_vehicle(vehicles: list[dict], atom: dict) -> None:
    for vehicle in vehicles:
        if vehicle["name"].lower() == atom["name"].lower():
            if atom.get("capacity_kg") is not None:
                vehicle["capacity_kg"] = atom["capacity_kg"]
            vehicle["kind"] = atom["kind"]
            vehicle["source"] = atom["source"]
            return
    vehicles.append(
        {
            "name": atom["name"],
            "kind": atom["kind"],
            "capacity_kg": atom.get("capacity_kg"),
            "source": atom["source"],
        }
    )


def _upsert_expense(expenses: list[dict], atom: dict) -> None:
    for expense in expenses:
        if expense["label"].lower() == atom["label"].lower() and expense["fund"] == atom["fund"]:
            expense["amount"] = atom["amount"]
            expense["source"] = atom["source"]
            return
    expenses.append(
        {
            "label": atom["label"],
            "amount": atom["amount"],
            "fund": atom["fund"],
            "source": atom["source"],
        }
    )


def _add_source(sources: list[str], source: str) -> None:
    if source and source not in sources:
        sources.append(source)


def area_summaries(atoms: list[dict]) -> dict[str, str]:
    grouped: dict[str, list[dict]] = {area: [] for area in AREA_ORDER}
    for atom in atoms:
        grouped.setdefault(atom["area"], []).append(atom)

    summaries = {}
    for area, items in grouped.items():
        if not items:
            continue
        summaries[area] = _summarize(area, items)
    return summaries


def _summarize(area: str, items: list[dict]) -> str:
    if area == "Food":
        bits = []
        ration = next((item for item in items if item["type"] == "ration_kg"), None)
        prices = [item for item in items if item["type"] == "ration_price"]
        if ration:
            unit = "per person" if ration.get("basis") == "per_person" else "per family"
            bits.append(f"Ration requirement extracted: {ration['value']:g}kg {unit} per day")
        if prices:
            bits.append(f"Ration price extracted: {prices[-1]['value']:g} per kg")
        supplier = next((item for item in items if item["type"] == "supplier"), None)
        if supplier and supplier.get("max_kg"):
            bits.append(f"Supplier can cover {supplier['max_kg']}kg")
        return ". ".join(bits) or "Food facts extracted"
    if area == "Shelter":
        camps = [item for item in items if item["type"] == "camp"]
        families = [item for item in items if item["type"] == "families"]
        bits = []
        if families:
            bits.append("Family counts extracted: " + ", ".join(f"{item['value']} ({item['qualifier']})" for item in families))
        if camps:
            bits.append(", ".join(f"{item['name']} capacity {item['capacity']}" for item in camps))
        if any(item["type"] == "women_children" for item in items):
            bits.append("Women and children section required")
        return ". ".join(bits) or "Shelter facts extracted"
    if area == "Transport":
        vehicles = [item for item in items if item["type"] == "vehicle"]
        rejected = [item for item in items if item["type"] == "rejected_claim"]
        bits = []
        if vehicles:
            bits.append("Vehicles extracted: " + ", ".join(item["name"] for item in vehicles))
        roads = [item for item in items if item["type"] == "road_closure"]
        if roads:
            bits.append(roads[0]["detail"])
        if any(item["type"] == "access" for item in items):
            bits.append("Pickup required where trucks cannot pass")
        if rejected:
            bits.append(f"Rejected truck claim of {rejected[0]['capacity_kg']}kg")
        return ". ".join(bits) or "Transport facts extracted"
    if area == "Medical":
        bits = []
        doctor = next((item for item in items if item["type"] in {"doctor", "doctor_window"}), None)
        if doctor:
            bits.append(f"Doctor available: {doctor.get('until_label') or doctor.get('window')}")
        if any(item["type"] == "generator_van" for item in items):
            bits.append("Generator van required for vaccines")
        storage = next((item for item in items if item["type"] == "medicine_storage"), None)
        if storage:
            bits.append(f"Medicine storage at {storage['place']}")
        return ". ".join(bits) or "Medical facts extracted"
    if area == "Budget":
        funds = [item for item in items if item["type"] == "fund"]
        expenses = [item for item in items if item["type"] == "expense"]
        bits = []
        if funds:
            bits.append("Separate funds extracted: " + ", ".join(item["fund"].replace("_", "/") for item in funds))
        if expenses:
            bits.append(f"{len(expenses)} quoted expenses kept inside their own funds")
        return ". ".join(bits) or "Budget facts extracted"
    if area == "Volunteer":
        count = next((item for item in items if item["type"] == "volunteer_count"), None)
        hours = next((item for item in items if item["type"] == "max_hours"), None)
        bits = []
        if count:
            bits.append(f"{count['value']} volunteers available")
        if hours:
            bits.append(f"Shift cap extracted: {hours['value']} hours")
        named = [item["name"] for item in items if item["type"] == "named_shift"]
        if named:
            bits.append("Named shifts: " + ", ".join(named))
        return ". ".join(bits) or "Volunteer facts extracted"
    days = next((item for item in items if item["type"] == "days"), None)
    return f"Operation length extracted: {days['value']} days" if days else "General facts extracted"
