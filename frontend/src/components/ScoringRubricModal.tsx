import { X, BookOpen } from 'lucide-react'

const SCORE_BANDS = [
  { range: '80–100', label: 'Strong', color: 'bg-green-100 text-green-800', desc: 'Clearly demonstrated with specific evidence from the video.' },
  { range: '60–79', label: 'Adequate', color: 'bg-yellow-100 text-yellow-800', desc: 'Present but vague or incomplete — mentioned but not substantiated.' },
  { range: '40–59', label: 'Weak', color: 'bg-orange-100 text-orange-800', desc: 'Implied but not stated — recruiter must infer from context.' },
  { range: '0–39', label: 'Missing', color: 'bg-red-100 text-red-800', desc: 'Not addressed or absent from the demo video.' },
]

const QUESTIONS = [
  {
    key: 'problem',
    question: 'What was the problem?',
    weight: '33%',
    lookFor: [
      'Who was affected (team, role, business unit)',
      'What the pain was (time cost, errors, manual effort)',
      'What constraint existed (volume, compliance, scale)',
    ],
    strong: 'Names specifics — team, time cost, frequency.',
    weak: 'Jumps straight to solution with no problem context.',
    flag: 'NO_PROBLEM_FRAMED',
    flagThreshold: '< 40',
  },
  {
    key: 'solution',
    question: 'What is the solution?',
    weight: '33%',
    lookFor: [
      'A real working build demonstrated on screen',
      'Live system, agent interaction, or workflow steps shown',
      'Specificity about architecture, tools, and design choices',
    ],
    strong: 'Shows live system, agent interaction, workflow steps.',
    weak: 'Describes an idea, shows slides only, or lists tools without demonstrating them.',
    flag: 'NO_BUILD_DEMONSTRATED',
    flagThreshold: '< 40',
  },
  {
    key: 'impact',
    question: 'What is the impact?',
    weight: '33%',
    lookFor: [
      'Quantified outcomes (time saved, users served, errors reduced)',
      'Adoption numbers or before/after comparison',
      'Business value tied to the problem stated earlier',
    ],
    strong: 'Gives at least one metric with context.',
    weak: 'Says "it improved efficiency" with no data.',
    flag: 'NO_IMPACT_SHOWN',
    flagThreshold: '< 40',
  },
]

const EVIDENCE_SOURCES = [
  { type: 'Transcript', desc: 'Spoken narration and dialogue, timestamped from Video Indexer audio analysis.' },
  { type: 'OCR', desc: 'On-screen text, slides, UI labels, and code captured from video frames.' },
  { type: 'Scene', desc: 'Visual labels and detected topics/keywords from Video Indexer scene analysis.' },
]

interface Props {
  open: boolean
  onClose: () => void
}

export default function ScoringRubricModal({ open, onClose }: Props) {
  if (!open) return null

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/40" onClick={onClose} />
      <div className="relative bg-white rounded-xl shadow-xl border border-gray-200 w-full max-w-3xl max-h-[90vh] overflow-hidden flex flex-col">
        <div className="flex items-center justify-between px-6 py-4 border-b border-gray-200 shrink-0">
          <div className="flex items-center gap-2">
            <BookOpen size={20} className="text-brand-600" />
            <h2 className="text-lg font-bold text-gray-900">Scoring Rubric</h2>
          </div>
          <button onClick={onClose} className="p-1 rounded-lg hover:bg-gray-100 text-gray-400 hover:text-gray-600">
            <X size={20} />
          </button>
        </div>

        <div className="overflow-y-auto px-6 py-5 space-y-6">
          {/* Relevance gate */}
          <section>
            <h3 className="text-sm font-semibold text-gray-900 mb-2">Relevance Gate (first)</h3>
            <p className="text-sm text-gray-600 mb-2">
              Before scoring, the system checks whether the candidate is demoing an AI build they created
              (chatbot, agent, workflow app). Community and client projects count. Only unrelated content
              (car reviews, entertainment with no AI build) is rejected.
            </p>
            <div className="flex items-center gap-2 text-xs">
              <span className="inline-flex items-center px-2 py-0.5 rounded bg-red-100 text-red-700 font-medium">
                NOT AI BUILDER DEMO
              </span>
              <span className="text-gray-500">Irrelevant videos are capped at 0–10 on all scores</span>
            </div>
          </section>

          {/* Overall */}
          <section>
            <h3 className="text-sm font-semibold text-gray-900 mb-2">Overall Score</h3>
            <p className="text-sm text-gray-600">
              Average of the three question scores (Problem, Solution, Impact), rounded to the nearest integer.
              Each question is scored 0–100 independently by Azure OpenAI using evidence from the candidate's demo video.
              Only applies when the video passes the relevance gate.
            </p>
          </section>

          {/* Score bands */}
          <section>
            <h3 className="text-sm font-semibold text-gray-900 mb-3">Score Bands</h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {SCORE_BANDS.map(b => (
                <div key={b.range} className="flex items-start gap-3 p-3 rounded-lg border border-gray-100 bg-gray-50">
                  <span className={`shrink-0 px-2 py-0.5 rounded text-xs font-bold ${b.color}`}>{b.range}</span>
                  <div>
                    <p className="text-xs font-semibold text-gray-800">{b.label}</p>
                    <p className="text-xs text-gray-500 mt-0.5">{b.desc}</p>
                  </div>
                </div>
              ))}
            </div>
          </section>

          {/* Questions */}
          <section>
            <h3 className="text-sm font-semibold text-gray-900 mb-3">Evaluation Questions</h3>
            <div className="space-y-4">
              {QUESTIONS.map(q => (
                <div key={q.key} className="rounded-lg border border-gray-200 p-4 space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <h4 className="text-sm font-semibold text-gray-900">{q.question}</h4>
                    <span className="text-xs text-gray-400 shrink-0">{q.weight} of overall</span>
                  </div>

                  <div>
                    <p className="text-xs font-medium text-gray-500 mb-1.5">What we look for</p>
                    <ul className="text-xs text-gray-600 space-y-1">
                      {q.lookFor.map(item => (
                        <li key={item} className="flex items-start gap-1.5">
                          <span className="text-brand-500 mt-0.5">•</span>
                          {item}
                        </li>
                      ))}
                    </ul>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                    <div className="bg-green-50 rounded px-3 py-2">
                      <p className="font-medium text-green-800 mb-0.5">Strong answer</p>
                      <p className="text-green-700">{q.strong}</p>
                    </div>
                    <div className="bg-red-50 rounded px-3 py-2">
                      <p className="font-medium text-red-800 mb-0.5">Weak answer</p>
                      <p className="text-red-700">{q.weak}</p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 text-xs">
                    <span className="inline-flex items-center px-2 py-0.5 rounded bg-red-100 text-red-700 font-medium">
                      {q.flag.replace(/_/g, ' ').toLowerCase().replace(/\b\w/g, c => c.toUpperCase())}
                    </span>
                    <span className="text-gray-500">Triggered when score {q.flagThreshold}</span>
                  </div>
                </div>
              ))}
            </div>
          </section>

          {/* Evidence */}
          <section>
            <h3 className="text-sm font-semibold text-gray-900 mb-3">Evidence Sources</h3>
            <p className="text-xs text-gray-500 mb-3">
              Scores are grounded in data extracted by Azure Video Indexer before being evaluated by GPT-4.1.
            </p>
            <div className="space-y-2">
              {EVIDENCE_SOURCES.map(e => (
                <div key={e.type} className="flex items-start gap-3 text-xs">
                  <span className="font-mono font-medium text-gray-700 bg-gray-100 px-2 py-0.5 rounded shrink-0">{e.type}</span>
                  <span className="text-gray-600">{e.desc}</span>
                </div>
              ))}
            </div>
          </section>

          {/* Color coding */}
          <section>
            <h3 className="text-sm font-semibold text-gray-900 mb-2">Table Colour Coding</h3>
            <div className="flex flex-wrap gap-4 text-xs text-gray-600">
              <span><span className="font-bold text-green-600">Green</span> ≥ 75</span>
              <span><span className="font-bold text-yellow-600">Yellow</span> 50–74</span>
              <span><span className="font-bold text-red-500">Red</span> &lt; 50</span>
            </div>
          </section>
        </div>
      </div>
    </div>
  )
}
