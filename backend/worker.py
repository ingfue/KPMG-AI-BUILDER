"""
Background worker — processes a candidate video through the full pipeline:
  Blob SAS URL → Video Indexer → wait → extract insights → score → save
Runs in a thread pool so the API remains responsive.
"""

import threading

from config import settings
from services.blob_service import BlobService
from services.video_indexer import VideoIndexerService
from services.table_service import TableService
from services.scorer import ScorerService


def get_services():
    blob = BlobService(settings.azure_storage_connection_string)
    vi = VideoIndexerService(
        settings.vi_account_id,
        settings.vi_location,
        settings.vi_subscription_key,
    )
    table = TableService(settings.azure_storage_connection_string)
    scorer = ScorerService(
        settings.azure_openai_endpoint,
        settings.azure_openai_key,
        settings.azure_openai_deployment,
    )
    return blob, vi, table, scorer


def process_candidate(job_id: str, candidate_id: str, blob_path: str, name: str, role: str):
    """Full pipeline for one candidate. Runs in a background thread."""
    blob, vi, table, scorer = get_services()

    try:
        table.update_candidate(job_id, candidate_id, viStatus="processing")

        sas_url = blob.get_video_sas_url(blob_path, expiry_hours=4)

        video_id = vi.upload_video(sas_url, name=f"{candidate_id}_{name}")
        table.update_candidate(job_id, candidate_id, viVideoId=video_id, viStatus="indexing")

        index = vi.wait_for_processing(video_id, timeout_seconds=900)

        insights = vi.extract_insights(index)
        blob.save_insights(candidate_id, index)

        scores = scorer.score(insights, role)
        ai_feedback = scorer.generate_feedback(scores, name, role)

        table.save_scores(job_id, candidate_id, scores)
        table.append_log(
            candidate_id=candidate_id,
            log_type="ai_feedback",
            content=ai_feedback,
            reviewer="system",
        )
        table.update_candidate(job_id, candidate_id, viStatus="indexed")

    except Exception as exc:
        table.update_candidate(
            job_id,
            candidate_id,
            viStatus="failed",
            errorMessage=str(exc)[:500],
        )


def rescore_candidate(job_id: str, candidate_id: str):
    """Re-run OpenAI scoring using saved Video Indexer insights (no re-upload)."""
    blob, vi, table, scorer = get_services()

    try:
        candidate = table.get_candidate(job_id, candidate_id)
        if not candidate:
            return

        name = candidate.get("name", "")
        role = candidate.get("role", "SC")

        index = blob.load_insights(candidate_id)
        if not index:
            raise RuntimeError("No saved Video Indexer insights found — re-upload required")

        insights = vi.extract_insights(index)
        scores = scorer.score(insights, role)
        ai_feedback = scorer.generate_feedback(scores, name, role)

        table.save_scores(job_id, candidate_id, scores)
        table.append_log(
            candidate_id=candidate_id,
            log_type="ai_feedback",
            content=ai_feedback,
            reviewer="system",
        )
        table.update_candidate(job_id, candidate_id, viStatus="indexed", errorMessage="")

    except Exception as exc:
        # Keep indexed so the candidate stays visible in Compare/Review
        table.update_candidate(
            job_id,
            candidate_id,
            viStatus="indexed",
            errorMessage=f"Re-score failed: {str(exc)[:480]}",
        )
        raise


def enqueue(job_id: str, candidate_id: str, blob_path: str, name: str, role: str):
    """Fire-and-forget: start processing in a background thread."""
    t = threading.Thread(
        target=process_candidate,
        args=(job_id, candidate_id, blob_path, name, role),
        daemon=True,
    )
    t.start()


def rescore_all(job_id: str) -> list[dict]:
    """Synchronously re-score every indexed candidate. Returns per-candidate results."""
    table = TableService(settings.azure_storage_connection_string)
    candidates = table.list_candidates(job_id)
    results = []
    for c in candidates:
        cid = c["RowKey"]
        status = c.get("viStatus")
        if status not in ("indexed", "failed"):
            continue
        try:
            rescore_candidate(job_id, cid)
            results.append({"candidateId": cid, "name": c.get("name", ""), "ok": True})
        except Exception as exc:
            results.append({"candidateId": cid, "name": c.get("name", ""), "ok": False, "error": str(exc)})
    return results


def enqueue_rescore(job_id: str, candidate_id: str):
    """Fire-and-forget: re-score in a background thread."""
    t = threading.Thread(
        target=rescore_candidate,
        args=(job_id, candidate_id),
        daemon=True,
    )
    t.start()
