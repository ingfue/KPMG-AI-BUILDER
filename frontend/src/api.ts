import axios from 'axios'

const api = axios.create({ baseURL: '/api' })

export interface Candidate {
  candidateId: string
  name: string
  role: string
  viStatus: string
  createdAt: string
  overallScore?: number | null
  problemScore?: number | null
  solutionScore?: number | null
  impactScore?: number | null
  redFlags?: string[]
  isRelevant?: boolean
  relevanceReason?: string
  problemBrief?: string
  solutionBrief?: string
  impactBrief?: string
  reviewerComment?: string | null
  reviewerDecision?: string | null
}

export interface QuestionCard {
  key: string
  question: string
  brief?: string
  answer: string
  score: number | null
  whyThisScore: string
  whatWasMissing: string
  evidence: { timestamp: string | null; type: string; text: string } | null
  flag?: string | null
}

export interface CandidateDetail extends Candidate {
  videoUrl?: string
  scores?: {
    overallScore: number
    problemScore: number | null
    solutionScore: number | null
    impactScore: number | null
    questions: QuestionCard[]
    redFlags: string[]
  }
  currentFeedback?: string
  currentDecision?: string
  reviewLog?: Array<{
    PartitionKey: string
    RowKey: string
    type: string
    content: string
    reviewer: string
    createdAt: string
  }>
}

export const candidatesApi = {
  list: (jobId = 'aibuilder-2026') =>
    api.get<Candidate[]>('/candidates', { params: { job_id: jobId } }).then(r => r.data),

  get: (id: string, jobId = 'aibuilder-2026') =>
    api.get<CandidateDetail>(`/candidates/${id}`, { params: { job_id: jobId } }).then(r => r.data),

  upload: (formData: FormData) =>
    api.post<{ candidateId: string; status: string }>('/candidates', formData).then(r => r.data),

  status: (id: string, jobId = 'aibuilder-2026') =>
    api.get<{ viStatus: string; errorMessage?: string }>(`/candidates/${id}/status`, { params: { job_id: jobId } }).then(r => r.data),

  rescore: (id: string, jobId = 'aibuilder-2026') =>
    api.post<{ candidateId: string; status: string; message: string }>(
      `/candidates/${id}/rescore`,
      null,
      { params: { job_id: jobId } },
    ).then(r => r.data),

  rescoreAll: (jobId = 'aibuilder-2026') =>
    api.post<{ message: string; results: Array<{ candidateId: string; name: string; ok: boolean; error?: string }> }>(
      '/candidates/rescore-all',
      null,
      { params: { job_id: jobId } },
    ).then(r => r.data),
}

export const reviewApi = {
  editFeedback: (candidateId: string, feedback: string, reviewer = 'hiring-team') =>
    api.patch(`/review/${candidateId}/feedback`, { feedback, reviewer }).then(r => r.data),

  addNote: (candidateId: string, note: string, reviewer = 'hiring-team') =>
    api.post(`/review/${candidateId}/notes`, { note, reviewer }).then(r => r.data),

  setDecision: (candidateId: string, decision: string, reviewer = 'hiring-team') =>
    api.post(`/review/${candidateId}/decision`, { decision, reviewer }).then(r => r.data),
}
