# AI Builder Video Evaluator — 3–4 Minute Speaking Script

**Target length:** 3 min 30 sec (flex 3:00–4:00)  
**Pace:** ~130 words/min → ~450 words total  
**Tip:** Rehearse once with a timer. If you run long, cut the Azure list on Slide 7 and shorten the demo.

---

## TIMING OVERVIEW

| Section | Slides / Screen | Time |
|---------|-----------------|------|
| Hook + Problem | Slides 1–2 | 0:35 |
| Solution + App | Slides 3–5 | 0:55 |
| Pipeline + Azure | Slides 6–7 | 0:45 |
| Live platform demo | App (localhost) | 1:00 |
| Tech walkthrough | Slide 10 + quick code | 0:35 |
| Close | Slide 11 | 0:10 |
| **Total** | | **~3:40** |

---

## SECTION 1 — OPENING + PROBLEM (Slides 1–2) · ~35 sec

**[Slide 1 — Title]**

> Hi, I'm [your name]. For the KPMG AI Builder assessment, I built an **AI Builder Video Evaluator** — a tool that automatically scores candidates from their demo videos.

**[Click → Slide 2]**

> Here's the problem. We're hiring AI Builders who need to show three things in a video: the **problem** they solved, the **solution** they built, and the **impact** it made. But reviewing dozens of videos manually is slow, inconsistent, and hard to compare side by side. So I asked: can we build the evaluator itself?

---

## SECTION 2 — SOLUTION + WHAT I BUILT (Slides 3–5) · ~55 sec

**[Slide 3]**

> The assignment isn't just about filtering resumes — it's about building something that **evaluates candidates well**. So I designed a meta-evaluation system around three questions every recruiter would ask.

**[Slide 4]**

> **What was the problem?** **What is the solution?** **What is the impact?** Each gets a score out of 100, backed by evidence from the video — transcript quotes, on-screen text, and scene labels — plus a one-line AI brief for quick comparison.

**[Slide 5]**

> I built a three-screen app. **Upload** — for this POC, I manually upload a candidate video; in production, that intake would be fully automated from the hiring system. **Compare** — see all candidates ranked with scores, flags, and shortlist status. **Review** — watch the video, read the AI analysis, edit feedback, and record your decision: Shortlist, Hold, or Pass. AI assists — the recruiter always decides.

---

## SECTION 3 — PIPELINE + AZURE (Slides 6–7) · ~45 sec

**[Slide 6]**

> Here's the flow. Video goes to **Azure Blob Storage**, then **Video Indexer** extracts speech, OCR, and scenes. **Azure OpenAI GPT-4.1** scores the three questions and generates feedback. Results land in **Table Storage** and show up in the React frontend. A background worker keeps the API fast while indexing runs.

**[Slide 7]**

> Six components power this: Blob for videos, Table Storage for scores and review logs, Video Indexer for insights, OpenAI for scoring, FastAPI for the API, and React for the UI. Everything is provisioned with a single PowerShell script.

---

## SECTION 4 — LIVE PLATFORM DEMO (Switch to app) · ~60 sec

**[Close carousel — open http://localhost:5173 — have backend running]**

> Let me show you it working.

**[Screen 1 — Upload] · ~15 sec**

> On Upload, I manually enter the candidate name, pick their role, and upload the demo video — that's just for this POC. In production, videos would flow in automatically from the application portal or ATS. Once received, the system sends it to Blob, kicks off Video Indexer, and processes in the background until Indexed.

**[Screen 2 — Compare] · ~25 sec**

> On Compare, every indexed candidate appears in a score table. Overall score plus Problem, Solution, and Impact — each with an AI one-liner underneath. Red flags surface automatically — like no build demonstrated or no impact shown. Reviewer comments and shortlist status show up here too. I can expand a row to see the full Q&A with evidence timestamps, or open the scoring rubric to explain how we score.

**[Screen 3 — Review] · ~20 sec**

> In Review, I watch the actual video alongside three Q&A cards — answer, evidence, why this score, and what was missing. AI-generated feedback is editable. I add my own notes and set a decision. Everything is logged.

---

## SECTION 5 — TECH WALKTHROUGH (Slide 10 or quick code glance) · ~35 sec

**[Optional: flip to Slide 10, or show VS Code for 20 sec]**

> On the tech side — the backend is FastAPI. `worker.py` runs the pipeline in a background thread. `scorer.py` holds the prompt that returns structured JSON with scores, briefs, and evidence. `video_indexer.py` wraps the Video Indexer API. The frontend is React with three screens and a proxy to the API. Infra is a PowerShell script that creates the resource group, storage, and OpenAI in one shot. No database server — just Table Storage inside the existing storage account. Simple, Azure-native, and built for a recruiter workflow.

---

## SECTION 6 — CLOSE (Slide 11) · ~10 sec

**[Slide 11 — Thank You]**

> That's the AI Builder Video Evaluator — evaluate smarter, decide faster. Happy to take questions. Thank you.

---

## FULL SCRIPT — READ-THROUGH (copy-paste for rehearsal)

Use this as one continuous narration. `[...]` = action cues, not spoken.

---

Hi, I'm [your name]. For the KPMG AI Builder assessment, I built an **AI Builder Video Evaluator** — a tool that automatically scores candidates from their demo videos.

[→ Slide 2]

We're hiring AI Builders who need to show the problem they solved, the solution they built, and the impact it made. Reviewing videos manually is slow and inconsistent — so I built the evaluator itself.

[→ Slides 3–4]

The system answers three questions: **What was the problem? What is the solution? What is the impact?** Each gets a score with video evidence and a one-line brief for comparison.

[→ Slide 5]

Three screens: **Upload** — manual for this POC, automated in production — **Compare** candidates side by side, **Review** with the video player, AI feedback, notes, and a Shortlist / Hold / Pass decision.

[→ Slides 6–7]

The pipeline: Blob Storage → Video Indexer → GPT-4.1 scoring → Table Storage → React UI. Six Azure components, one provisioning script.

[→ Open app :5173]

On Upload, I manually submit a candidate video for this POC — in prod that's automated. I watch it process. On Compare, I see scores, AI briefs, red flags, and shortlist status. On Review, I watch the video, read the analysis, edit feedback, and record my decision.

[→ Slide 10 or code — 20 sec max]

Under the hood: FastAPI backend, background worker, structured scoring prompts, Video Indexer integration, and a React frontend. Azure-native, no extra database.

[→ Slide 11]

That's the AI Builder Video Evaluator. Thank you — happy to answer questions.

---

## IF YOU'RE RUNNING LONG — CUT THESE FIRST

1. **Slide 7** — say "six Azure services, one script" instead of naming each
2. **Compare expand row** — skip expanding, just point at the table
3. **Tech walkthrough** — drop file names, keep "FastAPI, worker, OpenAI, React"
4. **Review notes** — only mention video + Q&A + decision

## IF YOU'RE RUNNING SHORT — ADD THESE

1. One real example: *"This candidate scored 88 overall — Problem 100, strong build shown, impact was the weak point."*
2. Mention the **scoring rubric** button on Compare
3. Name one red flag: *"NO_BUILD_DEMONSTRATED triggers when solution score drops below 40"*

---

## PRE-RECORD CHECKLIST

- [ ] Backend running: `uvicorn main:app --reload --port 8000`
- [ ] Frontend running: `npm run dev` → localhost:5173
- [ ] At least one indexed candidate visible on Compare
- [ ] Carousel open in browser tab beside the app
- [ ] Full screen carousel (F11) for slide portion, exit F11 for demo
- [ ] Rehearse full run once — aim for 3:30
