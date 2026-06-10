"""Heuristic + structured helpers for AI Builder video relevance."""

# Content types that are NEVER AI Builder demos on their own
IRRELEVANT_PATTERNS = [
    "range rover", "land rover", "car review", "vehicle review", "automotive review",
    "test drive", "horsepower", "torque", "mpg", "suv review", "sedan review",
    "truck review", "motorcycle review", "dealer", "lease vs buy",
    "unboxing", "gadget review", "phone review", "laptop review",
    "gameplay", "let's play", "movie review", "film review",
    "recipe", "cooking tutorial", "makeup tutorial",
    "fitness vlog", "travel vlog", "sports highlights", "highlights reel",
]

# Signals that the video IS a candidate AI build demo
AI_BUILDER_PATTERNS = [
    "chatbot", "chat bot", "bot", "agent", "agentic", "copilot", "assistant",
    "workflow", "automation", "application", "app", "prototype", "demo",
    "built", "build", "developed", "azure openai", "openai", "gpt", "llm",
    "langchain", "langgraph", "semantic kernel", "power platform", "plugin",
    "orchestrat", "prompt", "rag", "retrieval", "embedding",
    "ai builder", "kpmg", "copilot studio", "bot framework",
    "problem", "solution", "impact", "users", "navigate",
]


def insights_text_blob(insights: dict) -> str:
    parts = [insights.get("transcriptText", "")]
    parts.extend(insights.get("topics", []))
    parts.extend(insights.get("keywords", []))
    parts.extend(insights.get("labels", []))
    for block in insights.get("transcriptWithTimes", []):
        parts.append(block.get("text", ""))
    for block in insights.get("ocrTexts", []):
        parts.append(block.get("text", ""))
    return " ".join(p for p in parts if p).lower()


def heuristic_relevance(insights: dict) -> dict | None:
    """Return relevance dict only if video is clearly NOT an AI Builder demo."""
    blob = insights_text_blob(insights)
    if not blob.strip():
        return None

    irrelevant_hits = [p for p in IRRELEVANT_PATTERNS if p in blob]
    ai_hits = [p for p in AI_BUILDER_PATTERNS if p in blob]

    # Only reject when we see consumer-review content AND no AI build signals at all
    if irrelevant_hits and len(ai_hits) == 0:
        sample = ", ".join(irrelevant_hits[:3])
        return {
            "isRelevant": False,
            "score": 5,
            "reason": (
                f"Video appears to be unrelated consumer content ({sample}) "
                "with no AI/agent/chatbot build demonstrated."
            ),
            "source": "heuristic",
        }

    return None


def build_irrelevant_scores(relevance: dict, role: str) -> dict:
    """Fixed zero-score payload when video fails relevance."""
    reason = relevance.get("reason", "Not an AI Builder demo.")
    questions = []
    for q in [
        ("problem", "What was the problem?"),
        ("solution", "What is the solution?"),
        ("impact", "What is the impact the solution made?"),
    ]:
        questions.append({
            "key": q[0],
            "question": q[1],
            "brief": "Not an AI Builder demo — unrelated content.",
            "answer": (
                f"This video does not appear to be a candidate AI build demo. {reason}"
            ),
            "score": 0,
            "whyThisScore": (
                "Score is zero because the video is unrelated to an AI Builder submission — "
                f"no agent, chatbot, or application build is demonstrated. {reason}"
            ),
            "whatWasMissing": "A candidate demo of an AI-powered agent, chatbot, workflow, or application they built.",
            "evidence": {"timestamp": None, "type": "none", "text": reason},
        })

    return {
        "overallScore": 0,
        "problemScore": 0,
        "solutionScore": 0,
        "impactScore": 0,
        "questions": questions,
        "redFlags": ["NOT_AI_BUILDER_DEMO"],
        "relevance": relevance,
        "isRelevant": False,
    }
