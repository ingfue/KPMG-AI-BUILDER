import clsx from 'clsx'

const MAP: Record<string, { label: string; cls: string }> = {
  pending:    { label: 'Pending',    cls: 'bg-gray-100 text-gray-600' },
  processing: { label: 'Processing', cls: 'bg-yellow-100 text-yellow-700' },
  indexing:   { label: 'Analysing',  cls: 'bg-blue-100 text-blue-700 animate-pulse' },
  indexed:    { label: '✓ Indexed',  cls: 'bg-green-100 text-green-700' },
  failed:     { label: '✗ Failed',   cls: 'bg-red-100 text-red-700' },
}

export default function StatusBadge({ status }: { status: string }) {
  const { label, cls } = MAP[status] ?? { label: status, cls: 'bg-gray-100 text-gray-600' }
  return (
    <span className={clsx('inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium', cls)}>
      {label}
    </span>
  )
}
