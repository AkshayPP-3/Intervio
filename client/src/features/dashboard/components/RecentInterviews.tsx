import { STATUS_LABEL, STATUS_STYLE } from '../../../utils/constants'
import { formatDate, pct } from '../../../utils/helpers'
import type { Evaluation, Interview } from '../../../types/interview.types'

type RecentInterviewsProps = {
  interviews: Interview[]
  evaluations: Evaluation[]
  onOpen: (id: string) => void
}

export function RecentInterviews({ interviews, evaluations, onOpen }: RecentInterviewsProps) {
  if (interviews.length === 0) {
    return <p className="text-xs text-slate-500">No interviews yet. Your history will appear here.</p>
  }
  const byInterview = new Map(evaluations.map((e) => [e.interviewId, e]))
  return (
    <ul className="divide-y divide-slate-100">
      {interviews.map((i) => {
        const ev = byInterview.get(i.id)
        return (
          <li key={i.id}>
            <button
              onClick={() => onOpen(i.id)}
              className="flex w-full items-center justify-between gap-3 rounded-xl px-2 py-2.5 text-left transition hover:bg-slate-50"
            >
              <span className="min-w-0">
                <span className="block truncate text-xs font-semibold text-slate-900">{i.title}</span>
                <span className="mt-0.5 block truncate text-[11px] text-slate-500">
                  {[i.role, formatDate(i.createdAt)].filter(Boolean).join(' · ')}
                </span>
              </span>
              <span className="flex shrink-0 items-center gap-2.5">
                {ev?.overallScore != null && (
                  <span className="text-xs font-semibold text-slate-700">{pct(ev.overallScore)}</span>
                )}
                <span className={`rounded-full px-2.5 py-0.5 text-[11px] font-medium ${STATUS_STYLE[i.status]}`}>
                  {STATUS_LABEL[i.status]}
                </span>
              </span>
            </button>
          </li>
        )
      })}
    </ul>
  )
}
