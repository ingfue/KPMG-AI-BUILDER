import { useState, useRef, useEffect } from 'react'
import { Upload, FileVideo, CheckCircle2, AlertCircle, Loader2, RefreshCw } from 'lucide-react'
import { candidatesApi, type Candidate } from '../api'
import StatusBadge from '../components/StatusBadge'
import ScoreBar from '../components/ScoreBar'

const ROLES = [
  { value: 'SC', label: 'AI Builder — Senior Consultant' },
  { value: 'Manager', label: 'AI Builder — Manager' },
]

export default function Screen1Upload() {
  const [name, setName] = useState('')
  const [role, setRole] = useState('SC')
  const [file, setFile] = useState<File | null>(null)
  const [uploading, setUploading] = useState(false)
  const [success, setSuccess] = useState('')
  const [error, setError] = useState('')
  const [candidates, setCandidates] = useState<Candidate[]>([])
  const [loading, setLoading] = useState(true)
  const fileRef = useRef<HTMLInputElement>(null)

  const fetchCandidates = async () => {
    try {
      const data = await candidatesApi.list()
      setCandidates(data)
    } catch {
      // silently fail on list
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchCandidates()
    const interval = setInterval(fetchCandidates, 8000)
    return () => clearInterval(interval)
  }, [])

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!name.trim() || !file) return
    setUploading(true)
    setError('')
    setSuccess('')
    try {
      const fd = new FormData()
      fd.append('name', name.trim())
      fd.append('role', role)
      fd.append('file', file)
      await candidatesApi.upload(fd)
      setSuccess(`${name} uploaded — analysis started`)
      setName('')
      setFile(null)
      if (fileRef.current) fileRef.current.value = ''
      fetchCandidates()
    } catch (err: any) {
      setError(err.response?.data?.detail || 'Upload failed. Check your connection and try again.')
    } finally {
      setUploading(false)
    }
  }

  const inProgress = candidates.filter(c => ['processing', 'indexing', 'pending'].includes(c.viStatus))
  const done = candidates.filter(c => c.viStatus === 'indexed' || c.viStatus === 'failed')

  return (
    <div className="space-y-8">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Upload Candidate Video</h1>
        <p className="mt-1 text-gray-500">
          Upload a demo video file. Azure Video Indexer will analyse it and generate evaluation scores.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Upload form */}
        <div className="lg:col-span-1">
          <div className="card p-6">
            <h2 className="font-semibold text-gray-900 mb-4">New Candidate</h2>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Candidate Name <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  value={name}
                  onChange={e => setName(e.target.value)}
                  placeholder="e.g. Alex Chen"
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm
                             focus:outline-none focus:ring-2 focus:ring-brand-500 focus:border-transparent"
                  required
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Role</label>
                <select
                  value={role}
                  onChange={e => setRole(e.target.value)}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm
                             focus:outline-none focus:ring-2 focus:ring-brand-500"
                >
                  {ROLES.map(r => (
                    <option key={r.value} value={r.value}>{r.label}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Demo Video <span className="text-red-500">*</span>
                </label>
                <div
                  className="border-2 border-dashed border-gray-300 rounded-lg p-6 text-center
                             hover:border-brand-400 cursor-pointer transition-colors"
                  onClick={() => fileRef.current?.click()}
                >
                  {file ? (
                    <div className="flex items-center gap-2 justify-center text-sm text-gray-700">
                      <FileVideo size={18} className="text-brand-600" />
                      <span className="truncate max-w-[160px]">{file.name}</span>
                    </div>
                  ) : (
                    <div className="space-y-1">
                      <Upload size={24} className="mx-auto text-gray-400" />
                      <p className="text-sm text-gray-500">Click to choose file</p>
                      <p className="text-xs text-gray-400">.mp4  .mov  .webm</p>
                    </div>
                  )}
                </div>
                <input
                  ref={fileRef}
                  type="file"
                  accept=".mp4,.mov,.webm,.avi,.mkv"
                  className="hidden"
                  onChange={e => setFile(e.target.files?.[0] ?? null)}
                />
              </div>

              {success && (
                <div className="flex items-center gap-2 text-sm text-green-700 bg-green-50 rounded-lg p-3">
                  <CheckCircle2 size={16} />
                  {success}
                </div>
              )}
              {error && (
                <div className="flex items-start gap-2 text-sm text-red-700 bg-red-50 rounded-lg p-3">
                  <AlertCircle size={16} className="mt-0.5 shrink-0" />
                  {error}
                </div>
              )}

              <button
                type="submit"
                disabled={uploading || !name.trim() || !file}
                className="btn-primary w-full justify-center"
              >
                {uploading ? (
                  <><Loader2 size={16} className="animate-spin" /> Uploading…</>
                ) : (
                  <><Upload size={16} /> Upload & Analyse</>
                )}
              </button>
            </form>

            {/* How it works */}
            <div className="mt-6 pt-6 border-t border-gray-100">
              <p className="text-xs font-medium text-gray-500 uppercase tracking-wide mb-3">How it works</p>
              {[
                ['1', 'Upload video file'],
                ['2', 'Azure Blob Storage'],
                ['3', 'Azure Video Indexer'],
                ['4', 'Azure OpenAI scores 3 questions'],
                ['5', 'Review results'],
              ].map(([n, label]) => (
                <div key={n} className="flex items-center gap-2 text-xs text-gray-500 mb-1.5">
                  <span className="w-5 h-5 rounded-full bg-brand-100 text-brand-700 flex items-center justify-center font-medium shrink-0">
                    {n}
                  </span>
                  {label}
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Candidates list */}
        <div className="lg:col-span-2 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-semibold text-gray-900">
              Submitted Candidates
              {candidates.length > 0 && (
                <span className="ml-2 text-sm font-normal text-gray-400">({candidates.length})</span>
              )}
            </h2>
            <button
              onClick={fetchCandidates}
              className="btn-secondary text-xs py-1.5 px-3"
            >
              <RefreshCw size={12} /> Refresh
            </button>
          </div>

          {loading ? (
            <div className="card p-8 text-center text-gray-400">
              <Loader2 size={24} className="animate-spin mx-auto mb-2" />
              Loading candidates…
            </div>
          ) : candidates.length === 0 ? (
            <div className="card p-8 text-center text-gray-400">
              <FileVideo size={40} className="mx-auto mb-3 opacity-40" />
              <p className="font-medium">No candidates yet</p>
              <p className="text-sm mt-1">Upload the first video to get started</p>
            </div>
          ) : (
            <div className="space-y-3">
              {/* In progress */}
              {inProgress.map(c => (
                <div key={c.candidateId} className="card p-4 flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div className="w-9 h-9 rounded-full bg-brand-100 text-brand-700 flex items-center justify-center font-semibold text-sm">
                      {c.name.charAt(0).toUpperCase()}
                    </div>
                    <div>
                      <p className="font-medium text-gray-900">{c.name}</p>
                      <p className="text-xs text-gray-400">{c.role === 'SC' ? 'Senior Consultant' : 'Manager'}</p>
                    </div>
                  </div>
                  <StatusBadge status={c.viStatus} />
                </div>
              ))}

              {/* Done */}
              {done.map(c => (
                <div key={c.candidateId} className="card p-4">
                  <div className="flex items-center justify-between mb-3">
                    <div className="flex items-center gap-3">
                      <div className="w-9 h-9 rounded-full bg-green-100 text-green-700 flex items-center justify-center font-semibold text-sm">
                        {c.name.charAt(0).toUpperCase()}
                      </div>
                      <div>
                        <p className="font-medium text-gray-900">{c.name}</p>
                        <p className="text-xs text-gray-400">{c.role === 'SC' ? 'Senior Consultant' : 'Manager'}</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-3">
                      {c.overallScore != null && (
                        <span className="text-lg font-bold text-gray-900">{c.overallScore}</span>
                      )}
                      <StatusBadge status={c.viStatus} />
                    </div>
                  </div>
                  {c.viStatus === 'indexed' && c.overallScore != null && (
                    <div className="grid grid-cols-3 gap-3 text-xs text-gray-500">
                      {[
                        ['Problem', c.problemScore],
                        ['Solution', c.solutionScore],
                        ['Impact', c.impactScore],
                      ].map(([label, score]) => (
                        <div key={label as string}>
                          <p className="mb-1">{label}</p>
                          <ScoreBar score={score as number | null} size="sm" />
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
