import { useState, useEffect, Fragment } from 'react'
import { useNavigate } from 'react-router-dom'
import { ChevronDown, ChevronUp, ArrowRight, RefreshCw, Loader2, BarChart2, BookOpen } from 'lucide-react'
import { candidatesApi, type Candidate } from '../api'
import ScoringRubricModal from '../components/ScoringRubricModal'

const FLAG_META: Record<string, { label: string; desc: string }> = {
  NO_BUILD_DEMONSTRATED: {
    label: 'No build shown',
    desc: 'Video did not show a working system, prototype, or live demo.',
  },
  NO_IMPACT_SHOWN: {
    label: 'No impact',
    desc: 'No measurable outcome, adoption data, or before/after comparison found.',
  },
  NO_PROBLEM_FRAMED: {
    label: 'No problem framed',
    desc: 'Video jumped straight to solution without explaining the problem or who it affects.',
  },
  NOT_AI_BUILDER_DEMO: {
    label: 'Not AI Builder demo',
    desc: 'No AI/agent/chatbot build demonstrated — unrelated content (e.g. car review, entertainment).',
  },
}

function RedFlagBadge({ flag }: { flag: string }) {
  const meta = FLAG_META[flag] ?? { label: flag, desc: '' }
  return (
    <span
      title={meta.desc}
      className="inline-flex items-center px-2 py-0.5 rounded text-xs font-medium bg-red-100 text-red-700 cursor-help"
    >
      {meta.label}
    </span>
  )
}

function ScoreCell({ score }: { score: number | null | undefined }) {
  if (score == null) return <span className="text-gray-300 text-xs">—</span>
  const color = score >= 75 ? 'text-green-600' : score >= 50 ? 'text-yellow-600' : 'text-red-500'
  return <span className={`font-bold text-base ${color}`}>{score}</span>
}

const DECISION_STYLE: Record<string, string> = {
  shortlist: 'bg-green-100 text-green-700',
  hold: 'bg-yellow-100 text-yellow-700',
  pass: 'bg-red-100 text-red-700',
}

function DecisionBadge({ decision }: { decision: string | null | undefined }) {
  if (!decision) return null
  return (
    <span className={`inline-flex items-center px-2 py-0.5 rounded text-xs font-medium capitalize ${DECISION_STYLE[decision] ?? 'bg-gray-100 text-gray-600'}`}>
      {decision}
    </span>
  )
}

function ShortlistStatus({ decision }: { decision: string | null | undefined }) {
  if (!decision) {
    return <span className="text-xs text-gray-400 italic">Not set</span>
  }
  return <DecisionBadge decision={decision} />
}

function truncate(text: string, max = 80) {
  const t = text.trim()
  if (t.length <= max) return t
  const cut = t.slice(0, max)
  const lastSpace = cut.lastIndexOf(' ')
  return (lastSpace > 0 ? cut.slice(0, lastSpace) : cut) + '…'
}

export default function Screen2Comparison() {
  const [candidates, setCandidates] = useState<Candidate[]>([])
  const [loading, setLoading] = useState(true)
  const [expanded, setExpanded] = useState<string | null>(null)
  const [expandedDetails, setExpandedDetails] = useState<any>(null)
  const [detailLoading, setDetailLoading] = useState(false)
  const [sortBy, setSortBy] = useState<'overall' | 'problem' | 'solution' | 'impact'>('overall')
  const [rubricOpen, setRubricOpen] = useState(false)
  const [refreshing, setRefreshing] = useState(false)
  const navigate = useNavigate()

  const isIndexed = (c: Candidate) =>
    c.viStatus === 'indexed' || (c.viStatus === 'failed' && c.overallScore != null)

  const fetchCandidates = async (silent = false) => {
    if (!silent) setLoading(true)
    try {
      const data = await candidatesApi.list()
      setCandidates(data.filter(isIndexed))
    } catch {
    } finally {
      if (!silent) setLoading(false)
    }
  }

  const handleRefresh = async () => {
    setRefreshing(true)
    try {
      const data = await candidatesApi.list()
      const toRescore = data.filter(isIndexed)

      if (toRescore.length > 0) {
        const result = await candidatesApi.rescoreAll()
        const failed = result.results.filter(r => !r.ok)
        if (failed.length > 0) {
          alert(`Re-score failed for: ${failed.map(f => f.name).join(', ')}\n${failed[0]?.error ?? ''}`)
        }
      }

      await fetchCandidates(true)
      if (expanded) {
        try {
          const detail = await candidatesApi.get(expanded)
          setExpandedDetails(detail)
        } catch {
        }
      }
    } catch (err: any) {
      alert(err?.response?.data?.detail ?? 'Re-score failed. Is the backend running?')
    } finally {
      setRefreshing(false)
    }
  }

  useEffect(() => {
    fetchCandidates()
  }, [])

  const toggleExpand = async (candidateId: string) => {
    if (expanded === candidateId) {
      setExpanded(null)
      setExpandedDetails(null)
      return
    }
    setExpanded(candidateId)
    setDetailLoading(true)
    try {
      const detail = await candidatesApi.get(candidateId)
      setExpandedDetails(detail)
    } catch {
    } finally {
      setDetailLoading(false)
    }
  }

  const sorted = [...candidates].sort((a, b) => {
    const aScore = sortBy === 'overall' ? a.overallScore
      : sortBy === 'problem' ? a.problemScore
      : sortBy === 'solution' ? a.solutionScore
      : a.impactScore
    const bScore = sortBy === 'overall' ? b.overallScore
      : sortBy === 'problem' ? b.problemScore
      : sortBy === 'solution' ? b.solutionScore
      : b.impactScore
    return (bScore ?? 0) - (aScore ?? 0)
  })

  const COLS = [
    { key: 'overall', label: 'Overall' },
    { key: 'problem', label: 'Problem?' },
    { key: 'solution', label: 'Solution?' },
    { key: 'impact', label: 'Impact?' },
  ] as const

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Candidate Comparison</h1>
          <p className="text-gray-500 mt-1">
            {loading
              ? 'Loading candidates…'
              : `${candidates.length} candidate${candidates.length !== 1 ? 's' : ''} analysed`}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button onClick={() => setRubricOpen(true)} className="btn-secondary text-xs">
            <BookOpen size={12} /> Scoring Rubric
          </button>
          <button onClick={handleRefresh} className="btn-secondary text-xs" disabled={loading || refreshing}>
            {refreshing
              ? <><Loader2 size={12} className="animate-spin" /> Re-scoring…</>
              : <><RefreshCw size={12} /> Refresh</>}
          </button>
        </div>
      </div>

      {loading ? (
        <div className="flex items-center justify-center h-64 text-gray-400">
          <Loader2 size={24} className="animate-spin mr-2" /> Loading…
        </div>
      ) : candidates.length === 0 ? (
        <div className="text-center py-20 text-gray-400">
          <BarChart2 size={48} className="mx-auto mb-4 opacity-30" />
          <p className="font-medium text-gray-500">No indexed candidates yet</p>
          <p className="text-sm mt-1">Upload and wait for analysis to complete on Screen 1</p>
        </div>
      ) : (
      <div className="card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr className="bg-gray-50 border-b border-gray-200">
                <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wide w-48">
                  Candidate
                </th>
                {COLS.map(col => (
                  <th
                    key={col.key}
                    className="text-center px-4 py-3 text-xs font-semibold uppercase tracking-wide cursor-pointer select-none"
                    onClick={() => setSortBy(col.key)}
                  >
                    <span className={sortBy === col.key ? 'text-brand-600' : 'text-gray-500'}>
                      {col.label} {sortBy === col.key ? '▼' : ''}
                    </span>
                  </th>
                ))}
                <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wide min-w-[200px]">
                  Reviewer Comment
                </th>
                <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wide">
                  Flags
                </th>
                <th className="text-center px-4 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wide w-28">
                  Shortlist Status
                </th>
                <th className="w-10" />
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {sorted.map((c, idx) => (
                <Fragment key={c.candidateId}>
                  <tr
                    className="hover:bg-gray-50 transition-colors cursor-pointer"
                    onClick={() => toggleExpand(c.candidateId)}
                  >
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-3">
                        <div className="flex items-center justify-center w-7 h-7 rounded-full bg-gray-200 text-gray-500 text-xs font-bold shrink-0">
                          {idx + 1}
                        </div>
                        <div>
                          <p className="font-medium text-sm text-gray-900">{c.name}</p>
                          <p className="text-xs text-gray-400">{c.role === 'SC' ? 'Sr. Consultant' : 'Manager'}</p>
                          {c.isRelevant === false && (
                            <p className="text-xs text-red-600 mt-0.5">Not an AI Builder demo</p>
                          )}
                        </div>
                      </div>
                    </td>
                    <td className="text-center px-4 py-3"><ScoreCell score={c.overallScore} /></td>
                    <td className="px-4 py-3">
                      <div className="flex flex-col items-center gap-1">
                        <ScoreCell score={c.problemScore} />
                        {c.problemBrief && (
                          <p className="text-xs text-gray-400 text-center leading-tight max-w-[180px]">{c.problemBrief}</p>
                        )}
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex flex-col items-center gap-1">
                        <ScoreCell score={c.solutionScore} />
                        {c.solutionBrief && (
                          <p className="text-xs text-gray-400 text-center leading-tight max-w-[180px]">{c.solutionBrief}</p>
                        )}
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex flex-col items-center gap-1">
                        <ScoreCell score={c.impactScore} />
                        {c.impactBrief && (
                          <p className="text-xs text-gray-400 text-center leading-tight max-w-[180px]">{c.impactBrief}</p>
                        )}
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      {c.reviewerComment ? (
                        <p className="text-xs text-gray-600 leading-snug max-w-[220px]" title={c.reviewerComment}>
                          {truncate(c.reviewerComment)}
                        </p>
                      ) : (
                        <p className="text-xs text-gray-300 italic">No comment yet</p>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex flex-wrap gap-1">
                        {(c.redFlags ?? []).map(f => <RedFlagBadge key={f} flag={f} />)}
                      </div>
                    </td>
                    <td className="px-4 py-3 text-center">
                      <ShortlistStatus decision={c.reviewerDecision} />
                    </td>
                    <td className="px-4 py-3 text-right">
                      {expanded === c.candidateId
                        ? <ChevronUp size={16} className="text-gray-400 ml-auto" />
                        : <ChevronDown size={16} className="text-gray-400 ml-auto" />}
                    </td>
                  </tr>

                  {/* Expanded Q&A detail row */}
                  {expanded === c.candidateId && (
                    <tr key={`${c.candidateId}-detail`}>
                      <td colSpan={10} className="px-4 pb-4 pt-0 bg-gray-50">
                        {detailLoading ? (
                          <div className="py-6 text-center text-gray-400">
                            <Loader2 size={20} className="animate-spin mx-auto" />
                          </div>
                        ) : expandedDetails?.scores?.questions ? (
                          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-3">
                            {expandedDetails.scores.questions.map((q: any) => (
                              <div key={q.key} className="bg-white rounded-lg border border-gray-200 p-4 space-y-3">
                                <div className="flex items-start justify-between gap-2">
                                  <h4 className="text-sm font-semibold text-gray-900">{q.question}</h4>
                                  <span className={`text-lg font-bold shrink-0 ${
                                    (q.score ?? 0) >= 75 ? 'text-green-600'
                                    : (q.score ?? 0) >= 50 ? 'text-yellow-600'
                                    : 'text-red-500'
                                  }`}>{q.score ?? '—'}</span>
                                </div>

                                {q.brief && (
                                  <div className="bg-brand-50 rounded px-3 py-2">
                                    <p className="text-xs font-medium text-brand-700 mb-0.5">AI Brief</p>
                                    <p className="text-sm text-brand-900 font-medium">{q.brief}</p>
                                  </div>
                                )}

                                <div>
                                  <p className="text-xs font-medium text-gray-500 mb-1">Answer</p>
                                  <p className="text-sm text-gray-700">{q.answer}</p>
                                </div>

                                {q.evidence && (
                                  <div className="bg-gray-50 rounded px-3 py-2 text-xs text-gray-500 italic">
                                    {q.evidence.timestamp && <span className="font-mono font-medium text-gray-700">@{q.evidence.timestamp} </span>}
                                    [{q.evidence.type}] "{q.evidence.text}"
                                  </div>
                                )}

                                <div>
                                  <p className="text-xs font-medium text-green-700 mb-1">Why this score</p>
                                  <p className="text-xs text-gray-600">{q.whyThisScore}</p>
                                </div>

                                <div>
                                  <p className="text-xs font-medium text-amber-700 mb-1">What was missing</p>
                                  <p className="text-xs text-gray-600">{q.whatWasMissing}</p>
                                </div>
                              </div>
                            ))}
                          </div>
                        ) : (
                          <p className="py-4 text-sm text-gray-400">No score details available.</p>
                        )}

                        {(expandedDetails?.reviewerComment || expandedDetails?.currentFeedback || expandedDetails?.currentDecision || (expandedDetails?.reviewLog?.some((l: any) => l.type === 'note'))) && (
                          <div className="mt-4 bg-white rounded-lg border border-gray-200 p-4 space-y-3">
                            <div className="flex items-center justify-between gap-2">
                              <p className="text-sm font-semibold text-gray-900">Reviewer Input</p>
                              {expandedDetails?.currentDecision && (
                                <DecisionBadge decision={expandedDetails.currentDecision} />
                              )}
                            </div>

                            {expandedDetails?.reviewerComment && (
                              <div>
                                <p className="text-xs font-medium text-gray-500 mb-1">Latest comment</p>
                                <p className="text-sm text-gray-700 leading-relaxed">{expandedDetails.reviewerComment}</p>
                              </div>
                            )}

                            {expandedDetails?.reviewLog?.filter((l: any) => l.type === 'note').length > 0 && (
                              <div className="space-y-2">
                                <p className="text-xs font-medium text-gray-500">All notes</p>
                                {expandedDetails.reviewLog.filter((l: any) => l.type === 'note').map((n: any) => (
                                  <div key={n.RowKey} className="bg-gray-50 rounded px-3 py-2">
                                    <p className="text-sm text-gray-700">{n.content}</p>
                                    <p className="text-xs text-gray-400 mt-1">
                                      {n.reviewer} · {new Date(n.createdAt).toLocaleString()}
                                    </p>
                                  </div>
                                ))}
                              </div>
                            )}

                            {expandedDetails?.currentFeedback && expandedDetails.currentFeedback !== expandedDetails.reviewerComment && (
                              <div>
                                <p className="text-xs font-medium text-gray-500 mb-1">Feedback</p>
                                <p className="text-sm text-gray-600 leading-relaxed whitespace-pre-wrap">{expandedDetails.currentFeedback}</p>
                              </div>
                            )}
                          </div>
                        )}

                        <div className="mt-3 flex justify-end">
                          <button
                            className="btn-secondary text-xs"
                            onClick={() => navigate(`/review/${c.candidateId}`)}
                          >
                            Open in Review Portal <ArrowRight size={12} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  )}
                </Fragment>
              ))}
            </tbody>
          </table>
        </div>
      </div>
      )}

      <ScoringRubricModal open={rubricOpen} onClose={() => setRubricOpen(false)} />
    </div>
  )
}
