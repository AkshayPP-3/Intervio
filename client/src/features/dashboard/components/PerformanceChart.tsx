import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'

export type PerformancePoint = { day: string; score: number }

type PerformanceChartProps = {
  data: PerformancePoint[]
  /** Shown when there are no scores yet. */
  emptyText?: string
}

export function PerformanceChart({
  data,
  emptyText = 'No scores yet. Complete an interview to see your trend.',
}: PerformanceChartProps) {
  if (data.length === 0) {
    return (
      <div className="flex h-48 items-center justify-center rounded-xl border border-dashed border-slate-200 bg-slate-50/50 px-4 text-center">
        <p className="max-w-xs text-xs text-slate-500">{emptyText}</p>
      </div>
    )
  }
  return (
    <div className="h-48">
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={data} margin={{ top: 10, right: 12, left: -18, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
          <XAxis dataKey="day" axisLine={false} tickLine={false} tick={{ fontSize: 11, fill: '#64748b' }} />
          <YAxis
            domain={[0, 100]}
            tickFormatter={(v: number) => `${v}%`}
            axisLine={false}
            tickLine={false}
            tick={{ fontSize: 11, fill: '#64748b' }}
          />
          <Tooltip
            formatter={(v) => [`${v}%`, 'Score']}
            contentStyle={{
              background: '#ffffff',
              border: '1px solid #e2e8f0',
              borderRadius: 12,
              boxShadow: '0 4px 12px rgba(15,23,42,0.08)',
              fontSize: 12,
            }}
            labelStyle={{ color: '#0f172a', fontWeight: 600 }}
          />
          <Line
            type="monotone"
            dataKey="score"
            stroke="#4f46e5"
            strokeWidth={2.5}
            dot={{ r: 3.5, fill: '#0d9488', strokeWidth: 0 }}
            activeDot={{ r: 5.5, fill: '#4f46e5' }}
          />
        </LineChart>
      </ResponsiveContainer>
    </div>
  )
}
