import { stripMarkdownForDisplay } from '../interview.service'
import type { Question, QuestionReview } from '../interview.service'

type Props = {
  questions: Question[]
  answers: Record<string, string>
  questionReviews?: Record<string, QuestionReview>
}

function formatCandidateAnswer(question: Question, rawAnswer: string | undefined): string {
  if (!rawAnswer) return 'No answer recorded.'
  if (question.choices && /^\d+$/.test(rawAnswer.trim())) {
    const idx = Number(rawAnswer.trim())
    const opt = question.choices[idx]
    if (opt) return `${String.fromCharCode(65 + idx)}. ${opt}`
  }
  return rawAnswer
}

export function QuestionReviewList({ questions, answers, questionReviews }: Props) {
  return (
    <ol className="space-y-3">
      {questions.map((q, i) => {
        const review = questionReviews?.[q.id]
        const candidateAnswer = formatCandidateAnswer(q, answers[q.id])
        const fallbackExpected =
          q.choices && typeof q.correctOptionIndex === 'number' && q.choices[q.correctOptionIndex]
            ? `Correct option: ${String.fromCharCode(65 + q.correctOptionIndex)}. ${q.choices[q.correctOptionIndex]}`
            : ''
        const expectedAnswer = review?.expectedAnswer || fallbackExpected
        const isCoding = q.questionType === 'CODING'
        const isMcq = Array.isArray(q.choices) && typeof q.correctOptionIndex === 'number'
        const isCorrect = isMcq && answers[q.id] === String(q.correctOptionIndex)
        const displayQuestion = q.codingProblem
          ? `${q.codingProblem.title} (${q.codingProblem.difficulty} · ${q.codingProblem.platform})\n${q.codingProblem.statement.join('\n')}`
          : stripMarkdownForDisplay(q.questionText)

        return (
          <li key={q.id} className="rounded-xl border border-slate-200/80 bg-slate-50/70 p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-[11px] font-semibold text-indigo-600">
                Question {i + 1}
                {q.questionType ? ` · ${q.questionType.replaceAll('_', ' ')}` : ''}
              </p>
              {review?.maxMarks === 1 && typeof review.marksAwarded === 'number' && (
                <span
                  className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                    review.marksAwarded > 0
                      ? 'bg-emerald-50 text-emerald-700'
                      : 'bg-red-50 text-red-700'
                  }`}
                >
                  {review.marksAwarded} / {review.maxMarks} mark
                </span>
              )}
            </div>

            <p className="mt-1.5 whitespace-pre-wrap text-xs font-semibold leading-5 text-slate-900 wrap-break-words">
              {displayQuestion}
            </p>

            <div className="mt-3 grid gap-3 md:grid-cols-2">
              <div className="min-w-0 rounded-xl border border-slate-200/80 bg-white p-3">
                <p className="text-[10px] font-semibold uppercase tracking-wide text-slate-400">
                  Your answer
                </p>
                <p
                  className={`mt-1.5 whitespace-pre-wrap text-xs leading-5 text-slate-700 wrap-break-words ${
                    isCoding ? 'font-mono text-[11px]' : ''
                  }`}
                >
                  {candidateAnswer}
                </p>
              </div>

              {expectedAnswer && (
                <div className="min-w-0 rounded-xl border border-emerald-200/80 bg-emerald-50/50 p-3">
                  <p className="text-[10px] font-semibold uppercase tracking-wide text-teal-700">
                    Expected detailed answer
                  </p>
                  <p className="mt-1.5 whitespace-pre-wrap text-xs leading-5 text-slate-800 wrap-break-words">
                    {expectedAnswer}
                  </p>
                </div>
              )}
            </div>

            {isMcq && isCorrect ? (
              <p className="mt-3 rounded-xl border border-emerald-200/70 bg-emerald-50/60 px-3 py-2 text-xs leading-5 text-teal-800">
                <span className="font-semibold">What you did well: </span>
                Correct answer — well done.
              </p>
            ) : review?.mistakeFeedback ? (
              <p className="mt-3 rounded-xl border border-amber-200/70 bg-amber-50/60 px-3 py-2 text-xs leading-5 text-slate-700 wrap-break-words">
                <span className="font-semibold text-amber-900">
                  {isMcq ? 'Next step: ' : 'Where to improve: '}
                </span>
                {review.mistakeFeedback}
              </p>
            ) : null}
          </li>
        )
      })}
    </ol>
  )
}
