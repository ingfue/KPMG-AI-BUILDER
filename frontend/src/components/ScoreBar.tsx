import clsx from 'clsx'

function scoreColor(score: number) {
  if (score >= 75) return 'bg-green-500'
  if (score >= 50) return 'bg-yellow-400'
  return 'bg-red-400'
}

export default function ScoreBar({ score, size = 'md' }: { score: number | null; size?: 'sm' | 'md' }) {
  if (score === null || score === undefined) {
    return <span className="text-xs text-gray-400 italic">—</span>
  }
  return (
    <div className="flex items-center gap-2">
      <div className={clsx('score-bar flex-1', size === 'sm' ? 'h-1.5' : 'h-2')}>
        <div
          className={clsx('score-fill', scoreColor(score))}
          style={{ width: `${score}%` }}
        />
      </div>
      <span className={clsx('font-semibold tabular-nums', size === 'sm' ? 'text-xs w-6' : 'text-sm w-8')}>
        {score}
      </span>
    </div>
  )
}
