from fastapi import APIRouter, HTTPException
from pydantic import BaseModel

from config import settings
from services.table_service import TableService

router = APIRouter(prefix="/api/review", tags=["review"])

DEFAULT_JOB_ID = "aibuilder-2026"


def _table():
    return TableService(settings.azure_storage_connection_string)


class FeedbackEdit(BaseModel):
    feedback: str
    reviewer: str = "hiring-team"


class NoteCreate(BaseModel):
    note: str
    reviewer: str = "hiring-team"


class DecisionCreate(BaseModel):
    decision: str  # shortlist | hold | pass
    reviewer: str = "hiring-team"


@router.patch("/{candidate_id}/feedback")
def edit_feedback(candidate_id: str, body: FeedbackEdit, job_id: str = DEFAULT_JOB_ID):
    table = _table()
    candidate = table.get_candidate(job_id, candidate_id)
    if not candidate:
        raise HTTPException(404, "Candidate not found")

    original = table.get_latest_feedback(candidate_id) or ""
    table.append_log(
        candidate_id=candidate_id,
        log_type="edit",
        content=body.feedback,
        reviewer=body.reviewer,
        original_json=original,
    )
    return {"message": "Feedback updated"}


@router.post("/{candidate_id}/notes")
def add_note(candidate_id: str, body: NoteCreate, job_id: str = DEFAULT_JOB_ID):
    table = _table()
    candidate = table.get_candidate(job_id, candidate_id)
    if not candidate:
        raise HTTPException(404, "Candidate not found")

    table.append_log(
        candidate_id=candidate_id,
        log_type="note",
        content=body.note,
        reviewer=body.reviewer,
    )
    return {"message": "Note saved"}


@router.post("/{candidate_id}/decision")
def set_decision(candidate_id: str, body: DecisionCreate, job_id: str = DEFAULT_JOB_ID):
    allowed = {"shortlist", "hold", "pass"}
    if body.decision not in allowed:
        raise HTTPException(400, f"Decision must be one of: {', '.join(allowed)}")

    table = _table()
    candidate = table.get_candidate(job_id, candidate_id)
    if not candidate:
        raise HTTPException(404, "Candidate not found")

    table.append_log(
        candidate_id=candidate_id,
        log_type="decision",
        content=body.decision,
        reviewer=body.reviewer,
    )
    return {"message": f"Decision '{body.decision}' recorded"}


@router.get("/{candidate_id}/log")
def get_log(candidate_id: str, job_id: str = DEFAULT_JOB_ID):
    table = _table()
    candidate = table.get_candidate(job_id, candidate_id)
    if not candidate:
        raise HTTPException(404, "Candidate not found")
    return table.get_review_log(candidate_id)
