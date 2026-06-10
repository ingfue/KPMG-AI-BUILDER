import time
import httpx


VI_BASE = "https://api.videoindexer.ai"


class VideoIndexerService:
    def __init__(self, account_id: str, location: str, subscription_key: str):
        self.account_id = account_id
        self.location = location
        self.subscription_key = subscription_key

    def _get_access_token(self) -> str:
        url = f"{VI_BASE}/auth/{self.location}/Accounts/{self.account_id}/AccessToken"
        resp = httpx.get(
            url,
            params={"allowEdit": "true"},
            headers={"Ocp-Apim-Subscription-Key": self.subscription_key},
            timeout=30,
        )
        resp.raise_for_status()
        return resp.json()

    def upload_video(self, sas_url: str, name: str) -> str:
        """Submit video to Video Indexer. Returns video_id."""
        token = self._get_access_token()
        url = f"{VI_BASE}/{self.location}/Accounts/{self.account_id}/Videos"
        resp = httpx.post(
            url,
            params={
                "accessToken": token,
                "name": name,
                "videoUrl": sas_url,
                "indexingPreset": "Default",
                "streamingPreset": "Default",
                "sendSuccessEmail": "false",
            },
            timeout=60,
        )
        resp.raise_for_status()
        return resp.json()["id"]

    def get_index(self, video_id: str) -> dict:
        token = self._get_access_token()
        url = f"{VI_BASE}/{self.location}/Accounts/{self.account_id}/Videos/{video_id}/Index"
        resp = httpx.get(
            url,
            params={"accessToken": token, "includeSummarizedInsights": "true"},
            timeout=30,
        )
        resp.raise_for_status()
        return resp.json()

    def wait_for_processing(self, video_id: str, timeout_seconds: int = 900) -> dict:
        """Poll until processing is complete. Returns full insights."""
        start = time.time()
        while time.time() - start < timeout_seconds:
            index = self.get_index(video_id)
            state = index.get("state", "")
            if state == "Processed":
                return index
            if state == "Failed":
                raise RuntimeError(f"Video Indexer failed for video {video_id}")
            time.sleep(15)
        raise TimeoutError(f"Video Indexer timed out for video {video_id}")

    def extract_insights(self, index: dict) -> dict:
        """Pull the key signals out of the VI index for the scorer."""
        summarized = index.get("summarizedInsights", {})
        videos = index.get("videos", [])
        insights_list = videos[0].get("insights", {}) if videos else {}

        transcript_blocks = insights_list.get("transcript", [])
        transcript_text = " ".join(
            t.get("text", "") for t in transcript_blocks if t.get("text")
        )
        transcript_with_times = [
            {
                "text": t.get("text", ""),
                "start": t.get("instances", [{}])[0].get("start", ""),
            }
            for t in transcript_blocks
            if t.get("text")
        ]

        ocr_blocks = insights_list.get("ocr", [])
        ocr_texts = [
            {
                "text": o.get("text", ""),
                "start": o.get("instances", [{}])[0].get("start", ""),
            }
            for o in ocr_blocks
            if o.get("text")
        ]

        topics = [t.get("name", "") for t in summarized.get("topics", [])]
        keywords = [k.get("name", "") for k in summarized.get("keywords", [])]
        labels = [l.get("name", "") for l in summarized.get("labels", [])]
        sentiments = summarized.get("sentiments", [])

        scenes = insights_list.get("scenes", [])
        shots = insights_list.get("shots", [])

        has_audio = bool(transcript_text.strip())

        return {
            "hasAudio": has_audio,
            "transcriptText": transcript_text,
            "transcriptWithTimes": transcript_with_times[:40],
            "ocrTexts": ocr_texts[:40],
            "topics": topics,
            "keywords": keywords,
            "labels": labels,
            "sentiments": sentiments,
            "sceneCount": len(scenes),
            "shotCount": len(shots),
            "durationSeconds": summarized.get("duration", {}).get("seconds", 0),
        }
