import { useState, useEffect, useCallback } from 'react'
import { useParams, useNavigate, Link } from 'react-router-dom'
import {
  ChevronLeft, ChevronRight, Edit3, Save, X, Plus,
  CheckCircle2, Clock, XCircle, Loader2, Play, RefreshCw, Upload, AlertCircle,
} from 'lucide-react'
import { candidatesApi, reviewApi, type Candidate, type CandidateDetail, type QuestionCard } from '../api'
import ScoreBar from '../components/ScoreBar'
import StatusBadge from '../components/StatusBadge'

function DecisionButton({
  value, current, onClick, icon: Icon, color,
}: {
  value: string; current: string | undefined; onClick: () => void
  icon: any; color: string
}) {
  const active = current === value
  return (
    <button
      onClick={onClick}
      className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium border transition-colors ${
        active ? `${color} border-transparent` : 'border-gray-200 text-gray-600 hover:bg-gray-50'
      }`}
    >
      <Icon size={15} />
      {value.charAt(0).toUpperCase() + value.slice(1)}
    </button>
  )
}

export default function Screen3Review() {
  const { candidateId: paramId } = useParams<{ candidateId: string }>()
  const navigate = useNavigate()

  const [allCandidates, setAllCandidates] = useState<Candidate[]>([])
  const [pendingCandidates, setPendingCandidates] = useState<Candidate[]>([])
  const [listLoading, setListLoading] = useState(true)
  const [listError, setListError] = useState('')
  const [selectedId, setSelectedId] = useState<string | null>(paramId ?? null)
  const [detail, setDetail] = useState<CandidateDetail | null>(null)
  const [loading, setLoading] = useState(false)

  const [editingFeedback, setEditingFeedback] = useState(false)
  const [feedbackDraft, setFeedbackDraft] = useState('')
  const [savingFeedback, setSavingFeedback] = useState(false)

  const [noteText, setNoteText] = useState('')
  const [savingNote, setSavingNote] = useState(false)
  const [showNoteBox, setShowNoteBox] = useState(false)

  const [savingDecision, setSavingDecision] = useState(false)

  const fetchList = useCallback(async () => {
    setListError('')
    try {
      const data = await candidatesApi.list()
      const indexed = data.filter(
        c => c.viStatus === 'indexed' || (c.viStatus === 'failed' && c.overallScore != null),
      )
      const pending = data.filter(c => ['pending', 'processing', 'indexing'].includes(c.viStatus))
      setAllCandidates(indexed)
      setPendingCandidates(pending)
      setSelectedId(prev => {
        if (paramId && indexed.some(c => c.candidateId === paramId)) return paramId
        if (prev && indexed.some(c => c.candidateId === prev)) return prev
        return indexed[0]?.candidateId ?? null
      })
    } catch {
      setListError('Could not load candidates. Is the backend running on port 8000?')
    } finally {
      setListLoading(false)
    }
  }, [paramId])

  useEffect(() => {
    fetchList()
    const interval = setInterval(fetchList, 8000)
    return () => clearInterval(interval)
  }, [fetchList])

  useEffect(() => {
    if (!selectedId) return
    setLoading(true)
    setDetail(null)
    candidatesApi.get(selectedId)
      .then(d => {
        setDetail(d)
        setFeedbackDraft(d.currentFeedback ?? '')
      })
      .catch(() => setListError('Could not load candidate details.'))
      .finally(() => setLoading(false))
  }, [selectedId])

  const currentIndex = allCandidates.findIndex(c => c.candidateId === selectedId)

  const saveFeedback = async () => {
    if (!selectedId) return
    setSavingFeedback(true)
    await reviewApi.editFeedback(selectedId, feedbackDraft)
    setDetail(prev => prev ? { ...prev, currentFeedback: feedbackDraft } : prev)
    setEditingFeedback(false)
    setSavingFeedback(false)
  }

  const saveNote = async () => {
    if (!selectedId || !noteText.trim()) return
    setSavingNote(true)
    await reviewApi.addNote(selectedId, noteText.trim())
    setNoteText('')
    setShowNoteBox(false)
    const d = await candidatesApi.get(selectedId)
    setDetail(d)
    setSavingNote(false)
  }

  const makeDecision = async (decision: string) => {
    if (!selectedId) return
    setSavingDecision(true)
    await reviewApi.setDecision(selectedId, decision)
    setDetail(prev => prev ? { ...prev, currentDecision: decision } : prev)
    setSavingDecision(false)
  }

  const notes = detail?.reviewLog?.filter(l => l.type === 'note') ?? []

  if (listLoading) {
    return (
      <div className="flex items-center justify-center h-64 text-gray-400">
        <Loader2 size={24} className="animate-spin mr-2" /> Loading candidates…
      </div>
    )
  }

  if (listError) {
    return (
      <div className="text-center py-20 space-y-4">
        <AlertCircle size={48} className="mx-auto text-red-400" />
        <p className="font-medium text-gray-700">{listError}</p>
        <button onClick={() => { setListLoading(true); fetchList() }} className="btn-secondary text-sm mx-auto">
          <RefreshCw size={14} /> Retry
        </button>
      </div>
    )
  }

  if (allCandidates.length === 0) {
    return (
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Review Portal</h1>
          <p className="text-gray-500 mt-1">Watch the video, review AI analysis, log your feedback</p>
        </div>

        <div className="text-center py-16 text-gray-400 card">
          <Play size={48} className="mx-auto mb-4 opacity-30" />
          <p className="font-medium text-gray-500">No analysed candidates yet</p>
          <p className="text-sm mt-1 max-w-md mx-auto">
            {pendingCandidates.length > 0
              ? `${pendingCandidates.length} candidate${pendingCandidates.length !== 1 ? 's' : ''} still being analysed — check back shortly.`
              : 'Upload a video on Screen 1 and wait for analysis to finish.'}
          </p>

          {pendingCandidates.length > 0 && (
            <div className="mt-6 max-w-sm mx-auto space-y-2 text-left">
              {pendingCandidates.map(c => (
                <div key={c.candidateId} className="flex items-center justify-between bg-gray-50 rounded-lg px-4 py-3">
                  <span className="text-sm font-medium text-gray-800">{c.name}</span>
                  <StatusBadge status={c.viStatus} />
                </div>
              ))}
            </div>
          )}

          <div className="mt-6 flex items-center justify-center gap-3">
            <Link to="/" className="btn-primary text-sm">
              <Upload size={14} /> Go to Upload
            </Link>
            <button onClick={() => { setListLoading(true); fetchList() }} className="btn-secondary text-sm">
              <RefreshCw size={14} /> Refresh
            </button>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      {/* Header + candidate selector */}
      <div className="flex items-center justify-between flex-wrap gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Review Portal</h1>
          <p className="text-gray-500 mt-1">Watch the video, review AI analysis, log your feedback</p>
        </div>

        <div className="flex items-center gap-2">
          <button
            disabled={currentIndex <= 0}
            onClick={() => setSelectedId(allCandidates[currentIndex - 1].candidateId)}
            className="btn-secondary py-1.5 px-2 disabled:opacity-30"
          >
            <ChevronLeft size={16} />
          </button>

          <select
            value={selectedId ?? ''}
            onChange={e => {
              setSelectedId(e.target.value)
              navigate(`/review/${e.target.value}`)
            }}
            className="px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-brand-500"
          >
            {allCandidates.map(c => (
              <option key={c.candidateId} value={c.candidateId}>
                {c.name} — {c.overallScore ?? '?'}/100
              </option>
            ))}
          </select>

          <button
            disabled={currentIndex >= allCandidates.length - 1}
            onClick={() => setSelectedId(allCandidates[currentIndex + 1].candidateId)}
            className="btn-secondary py-1.5 px-2 disabled:opacity-30"
          >
            <ChevronRight size={16} />
          </button>

          <button onClick={() => { setListLoading(true); fetchList() }} className="btn-secondary py-1.5 px-2">
            <RefreshCw size={14} />
          </button>
        </div>
      </div>

      {loading && (
        <div className="flex items-center justify-center py-20 text-gray-400">
          <Loader2 size={24} className="animate-spin mr-2" /> Loading…
        </div>
      )}

      {!loading && detail && (
        <div className="grid grid-cols-1 xl:grid-cols-5 gap-6">
          {/* Left: video + scores */}
          <div className="xl:col-span-2 space-y-4">
            {/* Video player */}
            <div className="card overflow-hidden">
              {detail.videoUrl ? (
                <video
                  src={detail.videoUrl}
                  controls
                  className="w-full aspect-video bg-black"
                  preload="metadata"
                />
              ) : (
                <div className="aspect-video bg-gray-900 flex items-center justify-center text-gray-400">
                  <Play size={40} className="opacity-30" />
                </div>
              )}
              <div className="p-4">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="font-semibold text-gray-900">{detail.name}</p>
                    <p className="text-xs text-gray-400">{detail.role === 'SC' ? 'Senior Consultant' : 'Manager'}</p>
                  </div>
                  <StatusBadge status={detail.viStatus} />
                </div>
              </div>
            </div>

            {detail.isRelevant === false && (
              <div className="card p-4 bg-red-50 border-red-200">
                <p className="text-sm font-semibold text-red-800">Not an AI Builder demo</p>
                <p className="text-xs text-red-700 mt-1">
                  {detail.relevanceReason || 'This video does not appear relevant to the KPMG AI Builder job posting. Scores are capped.'}
                </p>
              </div>
            )}

            {/* Score summary */}
            {detail.scores && (
              <div className="card p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <p className="font-semibold text-gray-900">Scores</p>
                  <span className="text-2xl font-bold text-gray-900">{detail.scores.overallScore}</span>
                </div>
                {[
                  ['What was the problem?', detail.scores.problemScore],
                  ['What is the solution?', detail.scores.solutionScore],
                  ['What is the impact?', detail.scores.impactScore],
                ].map(([label, score]) => (
                  <div key={label as string}>
                    <p className="text-xs text-gray-500 mb-1">{label}</p>
                    <ScoreBar score={score as number | null} />
                  </div>
                ))}
                {(detail.scores.redFlags ?? []).length > 0 && (
                  <div className="pt-2 flex flex-wrap gap-1">
                    {detail.scores.redFlags.map(f => (
                      <span key={f} className="px-2 py-0.5 rounded text-xs bg-red-100 text-red-700">{f.replace(/_/g, ' ')}</span>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* Decision buttons */}
            <div className="card p-4">
              <p className="text-sm font-semibold text-gray-700 mb-3">Your Decision</p>
              <div className="flex gap-2 flex-wrap">
                <DecisionButton
                  value="shortlist"
                  current={detail.currentDecision ?? undefined}
                  onClick={() => makeDecision('shortlist')}
                  icon={CheckCircle2}
                  color="bg-green-100 text-green-700 border-green-200"
                />
                <DecisionButton
                  value="hold"
                  current={detail.currentDecision ?? undefined}
                  onClick={() => makeDecision('hold')}
                  icon={Clock}
                  color="bg-yellow-100 text-yellow-700 border-yellow-200"
                />
                <DecisionButton
                  value="pass"
                  current={detail.currentDecision ?? undefined}
                  onClick={() => makeDecision('pass')}
                  icon={XCircle}
                  color="bg-red-100 text-red-700 border-red-200"
                />
              </div>
              <p className="text-xs text-gray-400 mt-2">AI assists — you decide. All actions are logged.</p>
              {savingDecision && <p className="text-xs text-gray-400 mt-1">Saving…</p>}
            </div>
          </div>

          {/* Right: Q&A + feedback + notes */}
          <div className="xl:col-span-3 space-y-4">
            {/* Q&A cards */}
            {detail.scores?.questions?.map((q: QuestionCard) => (
              <div key={q.key} className="card p-4 space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <h3 className="font-semibold text-gray-900">{q.question}</h3>
                  <span className={`text-xl font-bold shrink-0 ${
                    (q.score ?? 0) >= 75 ? 'text-green-600'
                    : (q.score ?? 0) >= 50 ? 'text-yellow-600'
                    : 'text-red-500'
                  }`}>{q.score ?? '—'} <span className="text-xs font-normal text-gray-400">/ 100</span></span>
                </div>

                {q.brief && (
                  <div className="bg-brand-50 rounded-lg px-3 py-2">
                    <p className="text-xs font-semibold text-brand-700 mb-0.5">AI Brief</p>
                    <p className="text-sm text-brand-900 font-medium">{q.brief}</p>
                  </div>
                )}

                <div>
                  <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-1">Answer</p>
                  <p className="text-sm text-gray-700 leading-relaxed">{q.answer}</p>
                </div>

                {q.evidence && (
                  <div className="bg-gray-50 border border-gray-200 rounded-lg px-3 py-2 text-xs text-gray-500 italic">
                    {q.evidence.timestamp && (
                      <span className="font-mono font-semibold text-gray-700 not-italic">@{q.evidence.timestamp} </span>
                    )}
                    [{q.evidence.type}] &ldquo;{q.evidence.text}&rdquo;
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="bg-green-50 rounded-lg p-3">
                    <p className="text-xs font-semibold text-green-700 mb-1">Why this score</p>
                    <p className="text-xs text-gray-600 leading-relaxed">{q.whyThisScore}</p>
                  </div>
                  <div className="bg-amber-50 rounded-lg p-3">
                    <p className="text-xs font-semibold text-amber-700 mb-1">What was missing</p>
                    <p className="text-xs text-gray-600 leading-relaxed">{q.whatWasMissing}</p>
                  </div>
                </div>
              </div>
            ))}

            {/* AI Feedback */}
            <div className="card p-4">
              <div className="flex items-center justify-between mb-3">
                <div>
                  <p className="font-semibold text-gray-900">AI-Generated Feedback</p>
                  <p className="text-xs text-gray-400 mt-0.5">Generated by Azure OpenAI — edit as needed</p>
                </div>
                {!editingFeedback ? (
                  <button
                    onClick={() => { setEditingFeedback(true); setFeedbackDraft(detail.currentFeedback ?? '') }}
                    className="btn-secondary text-xs py-1.5"
                  >
                    <Edit3 size={12} /> Edit
                  </button>
                ) : (
                  <div className="flex gap-2">
                    <button onClick={() => setEditingFeedback(false)} className="btn-secondary text-xs py-1.5">
                      <X size={12} /> Cancel
                    </button>
                    <button onClick={saveFeedback} disabled={savingFeedback} className="btn-primary text-xs py-1.5">
                      {savingFeedback ? <Loader2 size={12} className="animate-spin" /> : <Save size={12} />} Save
                    </button>
                  </div>
                )}
              </div>

              {editingFeedback ? (
                <textarea
                  value={feedbackDraft}
                  onChange={e => setFeedbackDraft(e.target.value)}
                  rows={6}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm
                             focus:outline-none focus:ring-2 focus:ring-brand-500 resize-none"
                />
              ) : (
                <p className="text-sm text-gray-700 whitespace-pre-wrap leading-relaxed">
                  {detail.currentFeedback || <span className="text-gray-400 italic">No feedback generated yet.</span>}
                </p>
              )}
            </div>

            {/* Notes */}
            <div className="card p-4">
              <div className="flex items-center justify-between mb-3">
                <p className="font-semibold text-gray-900">Your Notes</p>
                <button
                  onClick={() => setShowNoteBox(v => !v)}
                  className="btn-secondary text-xs py-1.5"
                >
                  <Plus size={12} /> Add note
                </button>
              </div>

              {showNoteBox && (
                <div className="mb-3 space-y-2">
                  <textarea
                    value={noteText}
                    onChange={e => setNoteText(e.target.value)}
                    rows={3}
                    placeholder="Add your observation…"
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm
                               focus:outline-none focus:ring-2 focus:ring-brand-500 resize-none"
                  />
                  <div className="flex justify-end gap-2">
                    <button onClick={() => setShowNoteBox(false)} className="btn-secondary text-xs">Cancel</button>
                    <button
                      onClick={saveNote}
                      disabled={savingNote || !noteText.trim()}
                      className="btn-primary text-xs"
                    >
                      {savingNote ? <Loader2 size={12} className="animate-spin" /> : <Save size={12} />} Save note
                    </button>
                  </div>
                </div>
              )}

              {notes.length === 0 ? (
                <p className="text-sm text-gray-400 italic">No notes yet.</p>
              ) : (
                <div className="space-y-2">
                  {notes.map(n => (
                    <div key={n.RowKey} className="bg-gray-50 rounded-lg p-3">
                      <p className="text-sm text-gray-700">{n.content}</p>
                      <p className="text-xs text-gray-400 mt-1">
                        {n.reviewer} · {new Date(n.createdAt).toLocaleString()}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
