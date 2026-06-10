# AI Builder Video Evaluator

Evaluates KPMG AI Builder candidates from demo videos using Azure AI Video Indexer + Azure OpenAI.

Answers 3 questions from each video:
1. **What was the problem?**
2. **What is the solution?**
3. **What is the impact the solution made?**

---

## Three Screens

| Screen | Purpose |
|--------|---------|
| **Upload** | Upload candidate video → Azure Blob → Video Indexer → analysis starts |
| **Compare** | Side-by-side score table with expandable Q&A cards per candidate |
| **Review** | Watch video + AI feedback (editable) + notes log + Shortlist/Pass/Hold |

---

## Azure Services Used (Local Dev)

| Service | Role |
|---------|------|
| Azure Blob Storage | Stores MP4 files + raw Video Indexer insights JSON |
| Azure Table Storage | Stores candidates, scores, review logs (same storage account — no extra cost) |
| Azure AI Video Indexer | Extracts transcript, OCR, scenes, topics, keywords from video |
| Azure OpenAI (GPT-4.1) | Scores 3 questions + generates AI feedback |

> Key Vault and Container Apps are not needed for local development. Secrets live in your local `.env` file.

---

## Local Setup (3 steps)

### Step 1 — Provision Azure resources

```bash
# Edit your subscription ID in the script first:
# open infra/azure-provision.sh and set SUBSCRIPTION_ID

# Mac/Linux
chmod +x infra/azure-provision.sh
./infra/azure-provision.sh

# Windows (Git Bash or WSL)
bash infra/azure-provision.sh
```

The script prints all your connection strings at the end — copy them into `backend/.env`.

**Manual step for Video Indexer:**
1. Go to https://www.videoindexer.ai/ and sign in
2. Link the ARM account created by the script
3. Copy your **Account ID** and **Location**
4. Go to https://api-portal.videoindexer.ai/ and subscribe for a **Subscription Key**
5. Add to `backend/.env`

### Step 2 — Start the backend

```bash
cd backend

# Create virtual environment
python -m venv .venv

# Activate (Windows)
.venv\Scripts\activate
# Activate (Mac/Linux)
source .venv/bin/activate

pip install -r requirements.txt

# Create your .env from the example
copy .env.example .env    # Windows
cp .env.example .env      # Mac/Linux
# Fill in values from Step 1

uvicorn main:app --reload --port 8000
```

API is live at http://localhost:8000

### Step 3 — Start the frontend

```bash
cd frontend
npm install
npm run dev
```

Open **http://localhost:5173**

---

## Project Structure

```
AI Builder/
├── infra/
│   ├── azure-provision.sh     # One-shot Azure CLI provisioning
│   └── videoindexer.bicep     # Video Indexer ARM deployment
├── backend/
│   ├── main.py                # FastAPI app
│   ├── config.py              # Settings from .env
│   ├── worker.py              # Background processing thread
│   ├── routes/
│   │   ├── candidates.py      # Upload, list, get candidates
│   │   └── review.py          # Feedback, notes, decisions
│   ├── services/
│   │   ├── blob_service.py    # Azure Blob upload + SAS URLs
│   │   ├── video_indexer.py   # Video Indexer REST client
│   │   ├── table_service.py   # Azure Table Storage CRUD
│   │   └── scorer.py          # OpenAI 3-question scorer
│   └── requirements.txt
└── frontend/
    ├── src/
    │   ├── App.tsx
    │   ├── api.ts             # Axios API client
    │   ├── screens/
    │   │   ├── Screen1Upload.tsx
    │   │   ├── Screen2Comparison.tsx
    │   │   └── Screen3Review.tsx
    │   └── components/
    │       ├── StatusBadge.tsx
    │       └── ScoreBar.tsx
    └── package.json
```

---

## Environment Variables

```env
# Azure Storage (Blob + Table Storage)
AZURE_STORAGE_CONNECTION_STRING=...

# Azure OpenAI
AZURE_OPENAI_ENDPOINT=https://<resource>.openai.azure.com/
AZURE_OPENAI_KEY=...
AZURE_OPENAI_DEPLOYMENT=gpt-4.1

# Azure Video Indexer
VI_ACCOUNT_ID=...
VI_LOCATION=trial         # or your Azure region
VI_SUBSCRIPTION_KEY=...   # from https://api-portal.videoindexer.ai/
```

---

## Responsible AI

- AI scores and feedback are **advisory only** — human review is always required
- Employers watch the full video before deciding
- All feedback edits, notes, and decisions are logged with timestamp
- Original AI feedback is preserved when edited (full audit trail)
- Candidates evaluated only on what they demonstrate — not resume keywords or background

---

## AI Tool Disclosure

Built with assistance from Cursor AI for code scaffolding. All architectural decisions, evaluation rubric design, Azure service selection, and responsible AI constraints were made by the author. The 3-question scoring approach, visual-first video analysis strategy, and three-screen UX design are original design decisions.
