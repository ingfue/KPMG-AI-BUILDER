from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from config import settings
from routes.candidates import router as candidates_router
from routes.review import router as review_router

app = FastAPI(
    title="AI Builder Video Evaluator",
    description="Evaluates AI Builder candidates from demo videos using Azure Video Indexer + OpenAI",
    version="1.0.0",
)

origins = [o.strip() for o in settings.cors_origins.split(",")]
app.add_middleware(
    CORSMiddleware,
    allow_origins=origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(candidates_router)
app.include_router(review_router)


@app.get("/health")
def health():
    return {"status": "ok", "service": "AI Builder Video Evaluator"}
