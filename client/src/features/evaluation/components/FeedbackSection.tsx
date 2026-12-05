import { parseList } from '../../../utils/helpers'

type FeedbackSectionProps = {
  feedback: string | null
  strengths: string | null
  weaknesses: string | null
  tip?: string | null
}

function List({ title, items, tone }: { title: string; items: string[]; tone: string }) {
  return (
    <section className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
      <h2 className={`text-sm font-semibold ${tone}`}>{title}</h2>
      {items.length ? (
        <ul className="mt-2.5 list-disc space-y-1.5 pl-5 text-xs leading-5 text-slate-600">
          {items.map((s) => (
            <li key={s}>{s}</li>
          ))}
        </ul>
      ) : (
        <p className="mt-2 text-xs text-slate-400">None listed.</p>
      )}
    </section>
  )
}

export function FeedbackSection({ feedback, strengths, weaknesses, tip }: FeedbackSectionProps) {
  return (
    <div className="space-y-4">
      {feedback && (
        <section className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
          <h2 className="text-sm font-semibold text-slate-900">Feedback</h2>
          <p className="mt-2 whitespace-pre-wrap text-xs leading-5 text-slate-600">{feedback}</p>
        </section>
      )}
      <div className="grid gap-4 md:grid-cols-2">
        <List title="Strengths" items={parseList(strengths)} tone="text-teal-700" />
        <List title="What to improve" items={parseList(weaknesses)} tone="text-amber-700" />
      </div>
      {tip && (
        <section className="rounded-2xl border border-indigo-100 bg-indigo-50/75 p-5">
          <h2 className="text-xs font-semibold text-indigo-700">Prepare for your next interview</h2>
          <p className="mt-1.5 text-xs leading-5 text-slate-700">{tip}</p>
        </section>
      )}
    </div>
  )
}
