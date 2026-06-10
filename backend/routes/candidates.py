import uuid
from fastapi import APIRouter, File, Form, UploadFile, HTTPException

from config import settings
from services.blob_service import BlobService
from services.table_service import TableService
import worker

router = APIRouter(prefix="/api/candidates", tags=["candidates"])

DEFAULT_JOB_ID = "aibuilder-2026"


def _blob():
    return BlobService(settings.azure_storage_connection_string)


def _table():
    return TableService(settings.azure_storage_connection_string)


def _is_relevant(scores: dict) -> bool:
    if not scores:
        return True
    if "isRelevant" in scores:
        return bool(scores.get("isRelevant"))
    return "NOT_AI_BUILDER_DEMO" not in scores.get("redFlags", [])


@router.post("")
async def upload_candidate(
    name: str = Form(...),
    role: str = Form("SC"),
    job_id: str = Form(DEFAULT_JOB_ID),
    file: UploadFile = File(...),
):
    if not file.filename:
        raise HTTPException(400, "No file provided")

    allowed = {".mp4", ".mov", ".webm", ".avi", ".mkv"}
    ext = "." + file.filename.rsplit(".", 1)[-1].lower() if "." in file.filename else ""
    if ext not in allowed:
        raise HTTPException(400, f"File type {ext} not supported. Use: {', '.join(allowed)}")

    candidate_id = str(uuid.uuid4())
    blob_path = _blob().upload_video(
        candidate_id=candidate_id,
        job_id=job_id,
        data=await file.read(),
        filename=file.filename,
    )

    _table().create_candidate(
        job_id=job_id,
        candidate_id=candidate_id,
        name=name,
        blob_path=blob_path,
        role=role,
    )

    worker.enqueue(job_id, candidate_id, blob_path, name, role)

    return {"candidateId": candidate_id, "status": "pending", "message": "Upload successful, analysis started"}


@router.get("")
def list_candidates(job_id: str = DEFAULT_JOB_ID):
    table = _table()
    candidates = table.list_candidates(job_id)
    scores_list = table.list_scores(job_id)
    scores_map = {s["RowKey"]: s for s in scores_list}

    result = []
    for c in candidates:
        cid = c["RowKey"]
        s = scores_map.get(cid, {})
        questions = s.get("questions", [])
        q_map = {q["key"]: q for q in questions}

        result.append({
            "candidateId": cid,
            "name": c.get("name", ""),
            "role": c.get("role", "SC"),
            "viStatus": c.get("viStatus", "pending"),
            "createdAt": c.get("createdAt", ""),
            "overallScore": s.get("overallScore"),
            "problemScore": s.get("problemScore"),
            "solutionScore": s.get("solutionScore"),
            "impactScore": s.get("impactScore"),
            "redFlags": s.get("redFlags", []),
            "isRelevant": _is_relevant(s),
            "relevanceReason": s.get("relevance", {}).get("reason", ""),
            "scoredAt": s.get("scoredAt"),
            "problemBrief": q_map.get("problem", {}).get("brief", ""),
            "solutionBrief": q_map.get("solution", {}).get("brief", ""),
            "impactBrief": q_map.get("impact", {}).get("brief", ""),
            "reviewerComment": table.get_reviewer_comment(cid),
            "reviewerDecision": table.get_latest_decision(cid),
        })
    return result


@router.get("/{candidate_id}")
def get_candidate(candidate_id: str, job_id: str = DEFAULT_JOB_ID):
    table = _table()
    candidate = table.get_candidate(job_id, candidate_id)
    if not candidate:
        raise HTTPException(404, "Candidate not found")

    scores = table.get_scores(job_id, candidate_id)
    review_log = table.get_review_log(candidate_id)

    current_feedback = table.get_latest_feedback(candidate_id)
    current_decision = table.get_latest_decision(candidate_id)

    video_url = None
    if candidate.get("blobPath"):
        video_url = _blob().get_video_url(candidate["blobPath"])

    return {
        "candidateId": candidate_id,
        "name": candidate.get("name", ""),
        "role": candidate.get("role", "SC"),
        "viStatus": candidate.get("viStatus", "pending"),
        "createdAt": candidate.get("createdAt", ""),
        "videoUrl": video_url,
        "scores": scores,
        "isRelevant": _is_relevant(scores) if scores else True,
        "relevanceReason": (scores.get("relevance") or {}).get("reason", "") if scores else "",
        "currentFeedback": current_feedback,
        "currentDecision": current_decision,
        "reviewerComment": table.get_reviewer_comment(candidate_id),
        "reviewerDecision": current_decision,
        "reviewLog": review_log,
    }


@router.post("/rescore-all")
def rescore_all_candidates(job_id: str = DEFAULT_JOB_ID):
    """Synchronously re-score all indexed candidates (used by Compare Refresh)."""
    results = worker.rescore_all(job_id)
    ok = sum(1 for r in results if r.get("ok"))
    return {
        "message": f"Re-scored {ok}/{len(results)} candidates",
        "results": results,
    }


@router.post("/{candidate_id}/rescore")
def rescore(candidate_id: str, job_id: str = DEFAULT_JOB_ID):
    table = _table()
    candidate = table.get_candidate(job_id, candidate_id)
    if not candidate:
        raise HTTPException(404, "Candidate not found")
    status = candidate.get("viStatus")
    if status not in ("indexed", "failed"):
        raise HTTPException(400, "Candidate must be fully indexed before rescore")

    worker.enqueue_rescore(job_id, candidate_id)
    return {"candidateId": candidate_id, "status": "rescoring", "message": "Re-scoring started"}


@router.get("/{candidate_id}/status")
def get_status(candidate_id: str, job_id: str = DEFAULT_JOB_ID):
    candidate = _table().get_candidate(job_id, candidate_id)
    if not candidate:
        raise HTTPException(404, "Candidate not found")
    return {
        "candidateId": candidate_id,
        "viStatus": candidate.get("viStatus", "pending"),
        "errorMessage": candidate.get("errorMessage"),
    }
