type StatsCardProps = {
  title: string
  value: string | number
  hint?: string
  tone?: 'default' | 'teal' | 'indigo'
}

const VALUE_TONE = {
  default: 'text-slate-900',
  teal: 'text-teal-600',
  indigo: 'text-indigo-600',
}

export function StatsCard({ title, value, hint, tone = 'default' }: StatsCardProps) {
  return (
    <div className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
      <p className="text-xs font-medium text-slate-500">{title}</p>
      <p className={`mt-2 text-2xl font-bold tracking-tight ${VALUE_TONE[tone]}`}>{value}</p>
      {hint && <p className="mt-1.5 text-[11px] text-slate-400">{hint}</p>}
    </div>
  )
}
