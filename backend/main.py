"""NexaRelief API. Plans are computed here and stored in the browser."""

import os
from pathlib import Path
from typing import Optional

from dotenv import load_dotenv
from fastapi import FastAPI, Header, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import Response

from ai_service import answer_question, extract_structured_with_gemini, extraction_traces, prepare_messages, resolve_key, resolve_model
from models.schemas import AnalyzeRequest, ChatRequest, ReportRequest, UpdateRequest
from planner import build_plan, changed_modules, update_note
from report import build_budget_pdf, build_plan_pdf
from rules import extract_atoms, fold_atoms

load_dotenv(Path(__file__).with_name(".env"))

app = FastAPI(title="NexaRelief", version="1.0.0")
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/api/health")
def health(x_gemini_key: Optional[str] = Header(default=None, alias="X-Gemini-Key")):
    key = resolve_key(x_gemini_key)
    return {"status": "ok", "gemini_configured": bool(key or os.getenv("GEMINI_API_KEY")), "model": resolve_model()}


@app.post("/api/analyze")
async def analyze(body: AnalyzeRequest, x_gemini_key: Optional[str] = Header(default=None, alias="X-Gemini-Key")):
    plan, traces, mode, note = await _operate(body.messages, None, resolve_key(x_gemini_key), body.call_offset)
    return {"plan": plan, "traces": traces, "mode": mode, "update_note": note, "updated_modules": []}


@app.post("/api/update")
async def update(body: UpdateRequest, x_gemini_key: Optional[str] = Header(default=None, alias="X-Gemini-Key")):
    plan, traces, mode, note = await _operate(body.messages, body.plan, resolve_key(x_gemini_key), body.call_offset)
    changed = changed_modules(body.plan, plan)
    return {
        "plan": plan,
        "traces": traces,
        "mode": mode,
        "updated_modules": changed,
        "update_note": update_note(changed),
    }


@app.post("/api/chat")
async def chat(body: ChatRequest, x_gemini_key: Optional[str] = Header(default=None, alias="X-Gemini-Key")):
    if not body.plan:
        raise HTTPException(status_code=400, detail="Generate a plan before asking a question.")
    answer, trace = await answer_question(body.question.strip(), body.plan, resolve_key(x_gemini_key), body.call_offset)
    return {"answer": answer, "trace": trace}


@app.post("/api/report/plan")
def plan_report(body: ReportRequest):
    try:
        pdf = build_plan_pdf(body.plan)
    except Exception as exc:
        raise HTTPException(status_code=500, detail=f"Could not build the plan PDF ({exc.__class__.__name__}).") from exc
    return _pdf(pdf, "nexarelief-plan.pdf")


@app.post("/api/report/budget")
def budget_report(body: ReportRequest):
    try:
        pdf = build_budget_pdf(body.plan)
    except Exception as exc:
        raise HTTPException(status_code=500, detail=f"Could not build the budget PDF ({exc.__class__.__name__}).") from exc
    return _pdf(pdf, "nexarelief-budget.pdf")


async def _operate(raw: str, prior: Optional[dict], api_key: Optional[str], call_offset: int):
    if not raw or not raw.strip():
        raise HTTPException(status_code=400, detail="Add at least one emergency message.")
    prior_messages = (prior or {}).get("messages") or []
    prior_atoms = ((prior or {}).get("facts") or {}).get("atoms") or []
    all_messages, fresh = prepare_messages(raw, prior_messages)
    if not fresh:
        raise HTTPException(status_code=400, detail="Those messages were empty after reading.")

    regex_atoms = extract_atoms(fresh)
    structured_json, ai_atoms, structured_trace = await extract_structured_with_gemini(fresh, api_key, call_offset)
    new_atoms = regex_atoms + ai_atoms
    state = fold_atoms(prior_atoms + new_atoms)
    area_offset = call_offset + (1 if structured_trace else 0)
    traces, mode = await extraction_traces(fresh, new_atoms, api_key, area_offset)
    if structured_trace:
        traces = [structured_trace] + traces
        mode = "gemini"
    plan = build_plan(state, all_messages, mode)
    if structured_json:
        plan["ai_json"] = structured_json
    note = "Initial relief plan is ready."
    return plan, traces, mode, note


def _pdf(payload: bytes, filename: str) -> Response:
    return Response(
        content=payload,
        media_type="application/pdf",
        headers={"Content-Disposition": f'attachment; filename="{filename}"'},
    )


if __name__ == "__main__":
    import uvicorn

    uvicorn.run("main:app", host="127.0.0.1", port=8000, reload=True)
