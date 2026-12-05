import { Button } from '../../../components/ui/Button'
import { FeedbackSection } from '../../evaluation/components/FeedbackSection'
import { ScoreCard } from '../../evaluation/components/ScoreCard'
import { weakestTip } from '../../evaluation/evaluation.service'
import type { Evaluation, InterviewDetail, Question } from '../interview.service'

type Props = {
  interview: InterviewDetail
  questions: Question[]
  answers: Record<string, string>
  evaluation: Evaluation | null
  busy: boolean
  error: string | null
  onRetake: () => void
  onDashboard: () => void
}

function tipFor(e: Evaluation): string | null {
  const tip = weakestTip(e)
  return tip ? `${tip} You can retake this interview as many times as you like with fresh questions.` : null
}

export function ResultView({ interview, questions, answers, evaluation, busy, error, onRetake, onDashboard }: Props) {
  return (
    <div className="mx-auto w-full max-w-5xl space-y-4 px-4 py-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-teal-600">Interview complete</p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900">{interview.title}</h1>
          <p className="mt-1 text-xs text-slate-500">
            {[interview.role, interview.difficulty, interview.language].filter(Boolean).join(' · ')}
          </p>
        </div>
        <div className="flex gap-2">
          <Button variant="secondary" onClick={onDashboard}>
            Back to dashboard
          </Button>
          <Button onClick={onRetake} loading={busy}>
            {busy ? 'Preparing…' : 'Retake interview'}
          </Button>
        </div>
      </div>

      {error && (
        <p role="alert" className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-700">
          {error}
        </p>
      )}

      {!evaluation ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-5 text-xs text-slate-600">
          No evaluation is available for this interview.
        </div>
      ) : (
        <>
          <ScoreCard
            overall={evaluation.overallScore}
            technical={evaluation.technicalScore}
            communication={evaluation.communicationScore}
            confidence={evaluation.confidenceScore}
          />
          <FeedbackSection
            feedback={evaluation.feedback}
            strengths={evaluation.strengths}
            weaknesses={evaluation.weaknesses}
            tip={tipFor(evaluation)}
          />
        </>
      )}

      {interview.rounds.length > 0 && (
        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
          <h2 className="text-sm font-semibold text-slate-900">Round-wise results</h2>
          <ol className="mt-3 space-y-2.5">
            {interview.rounds.map((round) => (
              <li key={round.id} className="rounded-xl border border-slate-200/80 bg-slate-50/70 p-3.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-xs font-semibold text-slate-900">
                    {round.order}. {round.title}
                  </p>
                  {round.evaluation?.overallScore != null ? (
                    <span className="rounded-full bg-indigo-50 px-2.5 py-0.5 text-[11px] font-semibold text-indigo-700">
                      {Math.round(round.evaluation.overallScore)}/100
                    </span>
                  ) : (
                    <span className="text-[11px] text-slate-400">Included in overall score</span>
                  )}
                </div>
                {round.evaluation?.feedback && (
                  <p className="mt-2 text-xs leading-5 text-slate-600">{round.evaluation.feedback}</p>
                )}
              </li>
            ))}
          </ol>
        </section>
      )}

      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
        <h2 className="text-sm font-semibold text-slate-900">Question review</h2>
        <ol className="mt-3 space-y-3">
          {questions.map((q, i) => (
            <li key={q.id} className="rounded-xl border border-slate-200/80 bg-slate-50/70 p-4">
              <p className="text-[11px] font-semibold text-indigo-600">Question {i + 1}</p>
              <p className="mt-1 text-xs font-semibold text-slate-900">{q.questionText}</p>
              <p className="mt-2 whitespace-pre-wrap text-xs leading-5 text-slate-600">
                {answers[q.id] ?? 'No answer recorded.'}
              </p>
            </li>
          ))}
        </ol>
      </section>
    </div>
  )
}
