import json
from datetime import datetime, timezone
from azure.data.tables import TableServiceClient
from azure.core.exceptions import ResourceNotFoundError


class TableService:
    def __init__(self, connection_string: str):
        self.svc = TableServiceClient.from_connection_string(connection_string)

    def _table(self, name: str):
        return self.svc.get_table_client(name)

    # ── Candidates ────────────────────────────────────────────────────────────

    def create_candidate(
        self, job_id: str, candidate_id: str, name: str, blob_path: str, role: str
    ) -> None:
        entity = {
            "PartitionKey": job_id,
            "RowKey": candidate_id,
            "name": name,
            "blobPath": blob_path,
            "viVideoId": "",
            "viStatus": "pending",
            "role": role,
            "createdAt": datetime.now(timezone.utc).isoformat(),
        }
        self._table("Candidates").upsert_entity(entity)

    def update_candidate(self, job_id: str, candidate_id: str, **fields) -> None:
        entity = {"PartitionKey": job_id, "RowKey": candidate_id, **fields}
        self._table("Candidates").upsert_entity(entity)

    def get_candidate(self, job_id: str, candidate_id: str) -> dict | None:
        try:
            return dict(self._table("Candidates").get_entity(job_id, candidate_id))
        except ResourceNotFoundError:
            return None

    def list_candidates(self, job_id: str) -> list[dict]:
        entities = self._table("Candidates").query_entities(
            f"PartitionKey eq '{job_id}'"
        )
        results = [dict(e) for e in entities]
        results.sort(key=lambda x: x.get("createdAt", ""), reverse=True)
        return results

    # ── Scores ────────────────────────────────────────────────────────────────

    def save_scores(self, job_id: str, candidate_id: str, scores: dict) -> None:
        entity = {
            "PartitionKey": job_id,
            "RowKey": candidate_id,
            "overallScore": scores.get("overallScore", 0),
            "problemScore": scores.get("problemScore"),
            "solutionScore": scores.get("solutionScore"),
            "impactScore": scores.get("impactScore"),
            "questionsJson": json.dumps(scores.get("questions", [])),
            "redFlagsJson": json.dumps(scores.get("redFlags", [])),
            "relevanceJson": json.dumps(scores.get("relevance", {})),
            "isRelevant": scores.get("isRelevant", True),
            "scoredAt": datetime.now(timezone.utc).isoformat(),
        }
        self._table("Scores").upsert_entity(entity)

    def get_scores(self, job_id: str, candidate_id: str) -> dict | None:
        try:
            e = dict(self._table("Scores").get_entity(job_id, candidate_id))
            e["questions"] = json.loads(e.get("questionsJson", "[]"))
            e["redFlags"] = json.loads(e.get("redFlagsJson", "[]"))
            e["relevance"] = json.loads(e.get("relevanceJson", "{}"))
            return e
        except ResourceNotFoundError:
            return None

    def list_scores(self, job_id: str) -> list[dict]:
        entities = self._table("Scores").query_entities(
            f"PartitionKey eq '{job_id}'"
        )
        result = []
        for e in entities:
            d = dict(e)
            d["questions"] = json.loads(d.get("questionsJson", "[]"))
            d["redFlags"] = json.loads(d.get("redFlagsJson", "[]"))
            d["relevance"] = json.loads(d.get("relevanceJson", "{}"))
            result.append(d)
        return result

    # ── ReviewLog ─────────────────────────────────────────────────────────────

    def append_log(
        self,
        candidate_id: str,
        log_type: str,
        content: str,
        reviewer: str,
        original_json: str = "",
    ) -> None:
        ts = datetime.now(timezone.utc).isoformat()
        entity = {
            "PartitionKey": candidate_id,
            "RowKey": ts,
            "type": log_type,
            "content": content,
            "reviewer": reviewer,
            "originalJson": original_json,
            "createdAt": ts,
        }
        self._table("ReviewLog").upsert_entity(entity)

    def get_review_log(self, candidate_id: str) -> list[dict]:
        entities = self._table("ReviewLog").query_entities(
            f"PartitionKey eq '{candidate_id}'"
        )
        results = [dict(e) for e in entities]
        results.sort(key=lambda x: x.get("createdAt", ""))
        return results

    def get_latest_feedback(self, candidate_id: str) -> str | None:
        logs = self.get_review_log(candidate_id)
        edits = [l for l in logs if l["type"] == "edit"]
        if edits:
            return edits[-1]["content"]
        ai_logs = [l for l in logs if l["type"] == "ai_feedback"]
        if ai_logs:
            return ai_logs[-1]["content"]
        return None

    def get_latest_decision(self, candidate_id: str) -> str | None:
        logs = self.get_review_log(candidate_id)
        decisions = [l for l in logs if l["type"] == "decision"]
        return decisions[-1]["content"] if decisions else None

    def get_reviewer_comment(self, candidate_id: str) -> str | None:
        """Latest human reviewer input: note first, then edited feedback."""
        logs = self.get_review_log(candidate_id)
        notes = [l for l in logs if l["type"] == "note"]
        if notes:
            return notes[-1]["content"]
        edits = [l for l in logs if l["type"] == "edit"]
        if edits:
            return edits[-1]["content"]
        return None
