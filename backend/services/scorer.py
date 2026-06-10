import json
from openai import AzureOpenAI

from services.job_context import AI_BUILDER_RELEVANCE_CRITERIA, ROLE_EXPECTATIONS, ROLE_LABELS
from services.relevance import build_irrelevant_scores, heuristic_relevance


QUESTIONS = [
    {
        "key": "problem",
        "question": "What was the problem?",
        "guidance": (
            "Look for: who was affected, what pain existed, what constraint drove the build. "
            "Can be internal, client, or community users. "
            "Strong: specific users, time cost, volume, manual effort. "
            "If irrelevant video (no AI build): score 0."
        ),
    },
    {
        "key": "solution",
        "question": "What is the solution?",
        "guidance": (
            "Look for: chatbot, agent, copilot, workflow app, or automation the candidate built — shown live. "
            "Strong: working demo, UI walkthrough, agent interaction, architecture explained. "
            "Community/client apps count. If irrelevant video (no AI build): score 0."
        ),
    },
    {
        "key": "impact",
        "question": "What is the impact the solution made?",
        "guidance": (
            "Look for: measurable outcome from the AI build (time saved, users helped, accuracy, adoption). "
            "Strong: metric with context. Community/client impact counts. "
            "If irrelevant video (no AI build): score 0."
        ),
    },
]

RELEVANCE_THRESHOLD = 40
IRRELEVANT_SCORE_CAP = 10

SYSTEM_PROMPT = """You are an expert evaluator assessing AI Builder candidate demo videos for KPMG Canada.

Score problem, solution, and impact for any candidate demo of an AI build they created —
chatbots, agents, workflow apps, automations. Community and client use cases are valid.

Only zero-score irrelevant videos with no AI build (car reviews, entertainment, unrelated content).
Be direct, specific, and cite evidence. Always return valid JSON matching the schema exactly."""


def build_user_prompt(insights: dict, role: str) -> str:
    role_label = ROLE_LABELS.get(role, ROLE_LABELS["SC"])
    role_expectations = ROLE_EXPECTATIONS.get(role, ROLE_EXPECTATIONS["SC"])

    return f"""
Role being evaluated: {role} ({role_label})

{AI_BUILDER_RELEVANCE_CRITERIA}

Role-specific expectations:
{role_expectations}

Video insights extracted by Azure Video Indexer:
- Has audio: {insights.get('hasAudio', False)}
- Duration: {insights.get('durationSeconds', 0)} seconds
- Scene count: {insights.get('sceneCount', 0)}, Shot count: {insights.get('shotCount', 0)}
- Topics: {', '.join(insights.get('topics', [])) or 'none detected'}
- Keywords: {', '.join(insights.get('keywords', [])) or 'none detected'}
- Visual labels: {', '.join(insights.get('labels', [])) or 'none detected'}

Transcript (with timestamps):
{json.dumps(insights.get('transcriptWithTimes', []), indent=2) or 'No audio/transcript'}

OCR text from screen (with timestamps):
{json.dumps(insights.get('ocrTexts', []), indent=2) or 'No on-screen text detected'}

---

STEP 1 — Relevance gate (mandatory before scoring):
Decide if this video is an AI Builder candidate demo for the job posting above.
Examples of IRRELEVANT: car/vehicle reviews, consumer product reviews, entertainment vlogs with no AI build.
Examples of RELEVANT: chatbot demo, agent workflow, community assistant app, immigration Q&A bot, internal automation — any AI build the candidate created and demos.

Return a JSON object with this exact structure:
{{
  "relevance": {{
    "isRelevant": <true|false>,
    "score": <0-100 integer — how confident this is an AI Builder submission demo>,
    "reason": "<1-2 sentences: why relevant or why not. Name what the video is actually about if irrelevant>"
  }},
  "questions": [
    {{
      "key": "problem",
      "question": "What was the problem?",
      "brief": "<ONE sentence, max 12 words. If irrelevant: 'Not an AI Builder demo — unrelated content.'>",
      "answer": "<2-4 sentences. If irrelevant: explain video is not an AI Builder submission and what it actually covers>",
      "score": <0-100 integer>,
      "whyThisScore": "<2-3 sentences with evidence timestamp>",
      "whatWasMissing": "<gaps or N/A if irrelevant>",
      "evidence": {{"timestamp": "<HH:MM:SS or null>", "type": "<transcript|ocr|scene|none>", "text": "<excerpt>"}}
    }},
    {{
      "key": "solution",
      "brief": "<max 12 words>",
      ...same other fields...
    }},
    {{
      "key": "impact",
      "brief": "<max 12 words>",
      ...same other fields...
    }}
  ]
}}

SCORING RULES:
- If isRelevant is false OR relevance.score < {RELEVANCE_THRESHOLD}: ALL question scores MUST be 0–10.
  Do not give 90s to a car review, product unboxing, or any non-AI-Builder content.
- If isRelevant is true: score normally using bands below.

Score bands (only when relevant):
- 80-100: Clearly demonstrated with specific evidence
- 60-79: Present but vague or incomplete
- 40-59: Implied but not stated
- 0-39: Missing or not addressed

Question-specific guidance:
{json.dumps([{"question": q["question"], "guidance": q["guidance"]} for q in QUESTIONS], indent=2)}
"""


def _apply_relevance_gate(raw: dict) -> tuple[list, dict, list]:
    """Enforce low scores and flags when video is not an AI Builder demo."""
    relevance = raw.get("relevance", {})
    is_relevant = relevance.get("isRelevant", True)
    relevance_score = relevance.get("score", 100)
    questions = raw.get("questions", [])
    red_flags = []

    force_irrelevant = (
        not is_relevant
        or relevance_score < RELEVANCE_THRESHOLD
    )

    if force_irrelevant:
        red_flags.append("NOT_AI_BUILDER_DEMO")
        reason = relevance.get("reason", "Video does not appear to be an AI Builder candidate demo.")
        for q in questions:
            q["score"] = min(q.get("score", 0), IRRELEVANT_SCORE_CAP)
            if not q.get("brief"):
                q["brief"] = "Not an AI Builder demo — unrelated content."
            if reason and "unrelated" not in (q.get("answer") or "").lower():
                q["answer"] = (
                    f"This video does not appear to be an AI Builder submission for the KPMG posting. "
                    f"{reason} "
                    f"{q.get('answer', '')}"
                ).strip()
    else:
        score_map = {q["key"]: q.get("score") for q in questions}
        if (score_map.get("solution") or 0) < 40:
            red_flags.append("NO_BUILD_DEMONSTRATED")
        if (score_map.get("impact") or 0) < 40:
            red_flags.append("NO_IMPACT_SHOWN")
        if (score_map.get("problem") or 0) < 40:
            red_flags.append("NO_PROBLEM_FRAMED")

    return questions, relevance, red_flags


class ScorerService:
    def __init__(self, endpoint: str, api_key: str, deployment: str):
        self.client = AzureOpenAI(
            azure_endpoint=endpoint,
            api_key=api_key,
            api_version="2024-08-01-preview",
        )
        self.deployment = deployment

    def _check_relevance_llm(self, insights: dict, role: str) -> dict:
        """Dedicated strict relevance-only call."""
        blob_preview = insights.get("transcriptText", "")[:3000]
        topics = ", ".join(insights.get("topics", [])) or "none"
        keywords = ", ".join(insights.get("keywords", [])) or "none"

        prompt = f"""
You gate-check KPMG AI Builder candidate video submissions.

{AI_BUILDER_RELEVANCE_CRITERIA}

Role: {role}

Video topics: {topics}
Video keywords: {keywords}
Transcript excerpt: {blob_preview or 'no transcript'}

Question: Is the candidate demoing an AI-powered thing they built (chatbot, agent, workflow app, automation)?
- YES → isRelevant: true (even if community/client use case, not KPMG-internal)
- NO (car review, entertainment, no AI build) → isRelevant: false

Chatbots and community assistants ARE relevant AI Builder demos.

Return JSON only:
{{"isRelevant": <true|false>, "score": <0-100>, "reason": "<what is this video about>"}}
"""
        response = self.client.chat.completions.create(
            model=self.deployment,
            messages=[
                {"role": "system", "content": "Return strict JSON only. Mark relevant when candidate demos any AI build they created. Only mark irrelevant for clearly unrelated content with no AI project."},
                {"role": "user", "content": prompt},
            ],
            response_format={"type": "json_object"},
            temperature=0.0,
        )
        result = json.loads(response.choices[0].message.content)
        result["source"] = "llm"
        return result

    def score(self, insights: dict, role: str) -> dict:
        # Layer 1: fast heuristic (catches car reviews etc.)
        heuristic = heuristic_relevance(insights)
        if heuristic:
            return build_irrelevant_scores(heuristic, role)

        # Layer 2: dedicated relevance LLM call
        relevance = self._check_relevance_llm(insights, role)
        if not relevance.get("isRelevant", True) or relevance.get("score", 100) < RELEVANCE_THRESHOLD:
            return build_irrelevant_scores(relevance, role)

        response = self.client.chat.completions.create(
            model=self.deployment,
            messages=[
                {"role": "system", "content": SYSTEM_PROMPT},
                {"role": "user", "content": build_user_prompt(insights, role)},
            ],
            response_format={"type": "json_object"},
            temperature=0.1,
        )
        raw = json.loads(response.choices[0].message.content)
        questions, relevance, red_flags = _apply_relevance_gate(raw)

        scores = [q.get("score", 0) for q in questions if isinstance(q.get("score"), int)]
        overall = round(sum(scores) / len(scores)) if scores else 0

        score_map = {q["key"]: q.get("score") for q in questions}

        return {
            "overallScore": overall,
            "problemScore": score_map.get("problem"),
            "solutionScore": score_map.get("solution"),
            "impactScore": score_map.get("impact"),
            "questions": questions,
            "redFlags": red_flags,
            "relevance": relevance,
            "isRelevant": relevance.get("isRelevant", False) if relevance else False,
        }

    def generate_feedback(self, scores: dict, candidate_name: str, role: str) -> str:
        questions = scores.get("questions", [])
        relevance = scores.get("relevance", {})
        summary_lines = []
        for q in questions:
            summary_lines.append(
                f"- {q['question']} (Score: {q.get('score', 'N/A')}): {q.get('answer', '')}"
            )

        relevance_note = ""
        if not scores.get("isRelevant", True):
            relevance_note = f"""
RELEVANCE WARNING: This video was flagged as NOT relevant to the AI Builder posting.
Reason: {relevance.get('reason', 'Unrelated content')}
Do not treat this as a qualified candidate submission.
"""

        prompt = f"""
You are writing a concise hiring feedback note for an AI Builder candidate.

Candidate: {candidate_name}
Role: {role}
Overall Score: {scores.get('overallScore', 'N/A')}/100
Relevant to AI Builder posting: {scores.get('isRelevant', True)}
{relevance_note}

Question Scores and Answers:
{chr(10).join(summary_lines)}

Red Flags: {', '.join(scores.get('redFlags', [])) or 'None'}

Write 3 short paragraphs (2-3 sentences each):
1. Whether this is a valid AI Builder demo (if not, say so clearly first)
2. What is missing or unclear
3. Suggested interview probes — or recommend rejecting if video is irrelevant

Be direct. Do not praise irrelevant videos.
"""
        response = self.client.chat.completions.create(
            model=self.deployment,
            messages=[
                {"role": "system", "content": "You write concise, direct hiring feedback."},
                {"role": "user", "content": prompt},
            ],
            temperature=0.3,
            max_tokens=400,
        )
        return response.choices[0].message.content.strip()
