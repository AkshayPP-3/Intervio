import { useState } from 'react'
import { buildCodingSpokenText, stripMarkdownForDisplay } from '../interview.service'
import type { CodingProblem, Question } from '../interview.service'

type Props = {
  index: number
  question: Question
  speaking: boolean
  ttsSupported: boolean
  autoRead: boolean
  onAutoReadChange: (value: boolean) => void
  onListen: (spokenText: string) => void
  onStop: () => void
}

const DIFFICULTY_BADGE: Record<CodingProblem['difficulty'], string> = {
  Easy: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  Medium: 'bg-amber-50 text-amber-700 border-amber-200',
  Hard: 'bg-red-50 text-red-700 border-red-200',
}

function renderInlineCode(text: string) {
  const cleaned = stripMarkdownForDisplay(text)
  const parts = cleaned.split(/(`[^`]+`)/g)
  return parts.map((part, i) => {
    if (part.startsWith('`') && part.endsWith('`') && part.length > 2) {
      return (
        <code
          key={i}
          className="mx-0.5 rounded-md border border-slate-200 bg-slate-100 px-1.5 py-0.5 font-mono text-[12px] text-slate-800"
        >
          {part.slice(1, -1)}
        </code>
      )
    }
    return <span key={i}>{part}</span>
  })
}

export function CodingProblemPanel({
  index,
  question,
  speaking,
  ttsSupported,
  autoRead,
  onAutoReadChange,
  onListen,
  onStop,
}: Props) {
  const [showTopics, setShowTopics] = useState(false)
  const [showHint, setShowHint] = useState(false)
  const [showAllCompanies, setShowAllCompanies] = useState(false)

  const cp = question.codingProblem
  const spokenText = buildCodingSpokenText(question)

  if (!cp) {
    return (
      <section className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
          <span className="text-xs font-semibold text-indigo-600">Description</span>
          {ttsSupported && (
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={speaking ? onStop : () => onListen(spokenText)}
                className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-medium text-slate-700 hover:bg-slate-50"
              >
                {speaking ? 'Stop audio' : 'Read aloud'}
              </button>
              <button
                type="button"
                onClick={() => onAutoReadChange(!autoRead)}
                aria-pressed={autoRead}
                className={`rounded-lg px-2.5 py-1 text-[11px] font-medium transition ${
                  autoRead ? 'bg-indigo-50 text-indigo-700' : 'bg-slate-100 text-slate-500'
                }`}
              >
                Auto-read {autoRead ? 'on' : 'off'}
              </button>
            </div>
          )}
        </div>
        <div className="mt-4 whitespace-pre-wrap text-sm leading-6 text-slate-800 wrap-break-words">
          {stripMarkdownForDisplay(question.questionText)}
        </div>
      </section>
    )
  }

  const visibleCompanies = showAllCompanies ? cp.companies : cp.companies.slice(0, 3)
  const hiddenCount = Math.max(0, cp.companies.length - 3)

  return (
    <section
      className="min-w-0 rounded-2xl border border-slate-200/90 bg-white shadow-[0_1px_2px_rgba(15,23,42,0.03)]"
      aria-live="polite"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 px-5 py-3">
        <div className="flex items-center gap-3 text-xs font-semibold">
          <span className="border-b-2 border-indigo-600 pb-1 text-indigo-700">Description</span>
          {cp.platform && (
            <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-medium text-slate-600">
              {cp.platform}
            </span>
          )}
        </div>

        {ttsSupported && (
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={speaking ? onStop : () => onListen(spokenText)}
              className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-medium text-slate-700 transition hover:bg-slate-50"
            >
              {speaking ? 'Stop audio' : 'Read aloud'}
            </button>
            <button
              type="button"
              onClick={() => onAutoReadChange(!autoRead)}
              aria-pressed={autoRead}
              className={`rounded-lg px-2.5 py-1 text-[11px] font-medium transition ${
                autoRead
                  ? 'bg-indigo-50 text-indigo-700'
                  : 'bg-slate-100 text-slate-500 hover:text-slate-700'
              }`}
            >
              Auto-read {autoRead ? 'on' : 'off'}
            </button>
          </div>
        )}
      </div>

      <div className="space-y-5 p-5">
        <div>
          <h2 className="text-lg font-bold tracking-tight text-slate-900">
            {index + 1}. {cp.title}
          </h2>

          <div className="mt-2.5 flex flex-wrap items-center gap-2">
            <span
              className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${DIFFICULTY_BADGE[cp.difficulty]}`}
            >
              {cp.difficulty}
            </span>
            {cp.topics.length > 0 && (
              <button
                type="button"
                onClick={() => setShowTopics((v) => !v)}
                aria-expanded={showTopics}
                className="rounded-full border border-slate-200 bg-slate-50 px-2.5 py-0.5 text-[11px] font-medium text-slate-600 transition hover:bg-slate-100"
              >
                Topics
              </button>
            )}
            {cp.hint && (
              <button
                type="button"
                onClick={() => setShowHint((v) => !v)}
                aria-expanded={showHint}
                className="rounded-full border border-slate-200 bg-slate-50 px-2.5 py-0.5 text-[11px] font-medium text-slate-600 transition hover:bg-slate-100"
              >
                Hint
              </button>
            )}
          </div>

          {showTopics && cp.topics.length > 0 && (
            <div className="mt-2.5 flex flex-wrap gap-1.5">
              {cp.topics.map((topic) => (
                <span
                  key={topic}
                  className="rounded-lg bg-slate-100 px-2.5 py-1 text-[11px] font-medium text-slate-700"
                >
                  {topic}
                </span>
              ))}
            </div>
          )}

          {showHint && cp.hint && (
            <p className="mt-2.5 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs leading-5 text-amber-900">
              <span className="font-semibold">Hint: </span>
              {cp.hint}
            </p>
          )}
        </div>

        {cp.companies.length > 0 && (
          <div className="rounded-xl border border-slate-200/80 bg-slate-50/60 p-3.5">
            <div className="flex items-center justify-between gap-2 text-[11px] text-slate-500">
              <span className="font-semibold text-slate-700">
                Companies · {cp.companies.length}
              </span>
              <span>Mostly asked at</span>
            </div>
            <div className="mt-2 flex flex-wrap items-center gap-2">
              {visibleCompanies.map((company) => (
                <span
                  key={company.name}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-800 shadow-2xs"
                >
                  <span className="flex size-4 items-center justify-center rounded bg-indigo-50 text-[10px] font-bold text-indigo-700">
                    {company.name.charAt(0).toUpperCase()}
                  </span>
                  <span>{company.name}</span>
                  {company.frequency !== undefined && (
                    <span className="text-[10px] font-semibold text-slate-400">{company.frequency}</span>
                  )}
                </span>
              ))}
              {hiddenCount > 0 && !showAllCompanies && (
                <button
                  type="button"
                  onClick={() => setShowAllCompanies(true)}
                  className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-600 hover:bg-slate-100"
                >
                  +{hiddenCount}
                </button>
              )}
            </div>
          </div>
        )}

        <div className="space-y-3 text-sm leading-6 text-slate-700">
          {cp.statement.map((paragraph, i) => (
            <p key={i} className="wrap-break-words">
              {renderInlineCode(paragraph)}
            </p>
          ))}
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <div className="rounded-xl bg-slate-50 p-3">
            <p className="text-[11px] font-bold text-slate-900">Input format</p>
            <p className="mt-1 whitespace-pre-wrap text-xs leading-5 text-slate-700">{cp.inputFormat}</p>
          </div>
          <div className="rounded-xl bg-slate-50 p-3">
            <p className="text-[11px] font-bold text-slate-900">Output format</p>
            <p className="mt-1 whitespace-pre-wrap text-xs leading-5 text-slate-700">{cp.outputFormat}</p>
          </div>
        </div>

        <div className="space-y-4">
          {cp.examples.map((example, i) => (
            <div key={i}>
              <p className="text-xs font-bold text-slate-900">Example {i + 1}:</p>
              <div className="mt-1.5 space-y-1 rounded-r-xl border-l-2 border-slate-300 bg-slate-50/80 py-2.5 pl-3.5 pr-3 font-mono text-xs leading-5 text-slate-800">
                <p className="wrap-break-words whitespace-pre-wrap">
                  <span className="font-semibold text-slate-900">Input: </span>
                  {example.input}
                </p>
                <p className="wrap-break-words whitespace-pre-wrap">
                  <span className="font-semibold text-slate-900">Output: </span>
                  {example.output}
                </p>
                {example.explanation && (
                  <p className="wrap-break-words font-sans text-xs leading-5 text-slate-600">
                    <span className="font-semibold text-slate-800">Explanation: </span>
                    {example.explanation}
                  </p>
                )}
              </div>
            </div>
          ))}
        </div>

        {cp.constraints.length > 0 && (
          <div>
            <p className="text-xs font-bold text-slate-900">Constraints:</p>
            <ul className="mt-2 list-disc space-y-1.5 pl-5 text-xs text-slate-700">
              {cp.constraints.map((constraint, i) => (
                <li key={i} className="wrap-break-words">
                  <code className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[11px] text-slate-800">
                    {constraint}
                  </code>
                </li>
              ))}
            </ul>
          </div>
        )}

        {cp.followUp && (
          <p className="border-t border-slate-100 pt-3 text-xs leading-5 text-slate-600">
            <span className="font-semibold text-slate-900">Follow-up: </span>
            {cp.followUp}
          </p>
        )}
      </div>
    </section>
  )
}
