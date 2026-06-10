import json
from datetime import datetime, timedelta, timezone
from azure.storage.blob import BlobServiceClient, generate_blob_sas, BlobSasPermissions
from azure.core.exceptions import ResourceNotFoundError


class BlobService:
    VIDEOS_CONTAINER = "candidate-videos"
    INSIGHTS_CONTAINER = "vi-insights"

    def __init__(self, connection_string: str):
        self.client = BlobServiceClient.from_connection_string(connection_string)
        self.account_name = self.client.account_name
        # Extract account key for SAS generation
        params = dict(p.split("=", 1) for p in connection_string.split(";") if "=" in p)
        self.account_key = params.get("AccountKey", "")

    def upload_video(self, candidate_id: str, job_id: str, data: bytes, filename: str) -> str:
        blob_name = f"{job_id}/{candidate_id}/{filename}"
        container = self.client.get_container_client(self.VIDEOS_CONTAINER)
        container.upload_blob(name=blob_name, data=data, overwrite=True)
        return blob_name

    def get_video_sas_url(self, blob_name: str, expiry_hours: int = 4) -> str:
        expiry = datetime.now(timezone.utc) + timedelta(hours=expiry_hours)
        sas_token = generate_blob_sas(
            account_name=self.account_name,
            container_name=self.VIDEOS_CONTAINER,
            blob_name=blob_name,
            account_key=self.account_key,
            permission=BlobSasPermissions(read=True),
            expiry=expiry,
        )
        return f"https://{self.account_name}.blob.core.windows.net/{self.VIDEOS_CONTAINER}/{blob_name}?{sas_token}"

    def get_video_url(self, blob_name: str) -> str:
        """Readable URL for the video player (public-ish SAS, 24h)."""
        return self.get_video_sas_url(blob_name, expiry_hours=24)

    def save_insights(self, candidate_id: str, insights: dict) -> None:
        blob_name = f"{candidate_id}.json"
        container = self.client.get_container_client(self.INSIGHTS_CONTAINER)
        container.upload_blob(
            name=blob_name,
            data=json.dumps(insights, indent=2).encode(),
            overwrite=True,
        )

    def load_insights(self, candidate_id: str) -> dict:
        blob_name = f"{candidate_id}.json"
        try:
            blob = self.client.get_blob_client(self.INSIGHTS_CONTAINER, blob_name)
            return json.loads(blob.download_blob().readall())
        except ResourceNotFoundError:
            return {}
