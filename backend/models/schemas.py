from typing import Any, Optional

from pydantic import BaseModel, Field


class AnalyzeRequest(BaseModel):
    messages: str = Field(min_length=1)
    call_offset: int = 0


class UpdateRequest(BaseModel):
    messages: str = Field(min_length=1)
    plan: dict[str, Any]
    call_offset: int = 0


class ChatRequest(BaseModel):
    question: str = Field(min_length=1)
    plan: dict[str, Any]
    call_offset: int = 0


class ReportRequest(BaseModel):
    plan: dict[str, Any]


class HealthResponse(BaseModel):
    status: str
    gemini_configured: bool
    model: Optional[str] = None
