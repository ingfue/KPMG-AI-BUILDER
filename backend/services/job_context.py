"""KPMG AI Builder role context used for relevance gating before scoring."""

ROLE_LABELS = {
    "SC": "AI Builder — Senior Consultant",
    "Manager": "AI Builder — Manager",
}

AI_BUILDER_RELEVANCE_CRITERIA = """
A VALID submission video is a candidate presenting an AI build they created — a demo for the
KPMG AI Builder role. The candidate must show problem, solution, and impact around their build.

RELEVANT — score and evaluate normally:
- Chatbots, agents, copilots, assistants (community, client, or internal use cases)
- Workflow automation, orchestration, multi-step agentic applications
- Working prototype or live demo shown on screen (code, UI, agent interaction)
- Applications built with LLMs, Azure OpenAI, Copilot, Power Platform, LangChain, etc.
- Real user/business problem the candidate's AI solution addresses
- External/community projects COUNT if they demonstrate builder skills (e.g. a chatbot for a
  YouTube community, an immigration Q&A bot, a client workflow tool)

NOT required for relevance:
- Does NOT need to mention KPMG specifically
- Does NOT need to be an internal enterprise-only use case
- Does NOT need to use KPMG AI Lab language

IRRELEVANT — zero scores, do NOT evaluate problem/solution/impact:
- Product or vehicle reviews (cars, gadgets) with no AI build demonstrated
- Entertainment, vlogs, travel, sports, cooking, makeup — no candidate AI project
- Generic tutorials or lectures with no candidate-owned demo
- Marketing trailers with no working system shown
- Content where the subject is entirely unrelated to any AI/agent/chatbot/application build

Key test: Is the candidate demoing an AI-powered thing they built? If yes → relevant.
If the video is about something else entirely (a car, a movie, a recipe) → irrelevant.
"""

ROLE_EXPECTATIONS = {
    "SC": """
Senior Consultant level — hands-on builder demonstrating:
- A real problem they identified (any domain — internal, client, or community)
- Agent/chatbot/workflow/application they built and can demo
- Technical execution: integrations, prompts, tools, evaluation thinking
- Impact or adoption signals where possible
""",
    "Manager": """
Manager level — leadership + delivery of agentic AI initiatives:
- Complex problem framing and solution design
- Production-grade or near-production agent/application demo
- Governance, workflow design, human-AI handoffs where shown
- Impact, adoption, or scale considerations
""",
}
