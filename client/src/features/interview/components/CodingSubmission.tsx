import { useState } from 'react'
import { errorMessage } from '../../../services/api'
import { submitCodeSolution } from '../interview.service'
import type { CodeReview } from '../interview.service'

const LANGUAGES = [
  ['javascript', 'JavaScript'],
  ['typescript', 'TypeScript'],
  ['python', 'Python'],
  ['java', 'Java'],
  ['cpp', 'C++'],
  ['csharp', 'C#'],
  ['go', 'Go'],
  ['rust', 'Rust'],
] as const

type Props = {
  questionId: string
  savedCode?: string | null
  savedLanguage?: string | null
  review?: CodeReview | null
  onSubmitted: (code: string, language: string, review: CodeReview) => void
}

export function CodingSubmission({ questionId, savedCode, savedLanguage, review, onSubmitted }: Props) {
  const [code, setCode] = useState(savedCode ?? '')
  const [submittedCode, setSubmittedCode] = useState(savedCode ?? null)
  const [language, setLanguage] = useState(savedLanguage ?? 'python')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function submit() {
    if (!code.trim() || busy || submittedCode != null) return
    setBusy(true)
    setError(null)
    try {
      const result = await submitCodeSolution({ questionId, language, code })
      setSubmittedCode(code)
      onSubmitted(code, language, result.evaluation)
    } catch (e) {
      setError(errorMessage(e, 'Could not review this solution.'))
    } finally {
      setBusy(false)
    }
  }

  return (
    <section className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-sm font-semibold text-slate-900">Solution editor</h2>
          <p className="mt-0.5 text-xs text-slate-500">Reviewed statically by Intervio AI.</p>
        </div>
        <label className="text-xs font-medium text-slate-600">
          Language
          <select
            value={language}
            disabled={busy || submittedCode != null}
            onChange={(event) => setLanguage(event.target.value)}
            className="ml-2 h-8 rounded-lg border border-slate-200 bg-white px-2.5 text-xs text-slate-900 outline-none focus:border-indigo-500"
          >
            {LANGUAGES.map(([value, name]) => (
              <option key={value} value={value}>
                {name}
              </option>
            ))}
          </select>
        </label>
      </div>

      <textarea
        aria-label="Code solution"
        value={code}
        readOnly={submittedCode != null}
        onChange={(event) => setCode(event.target.value)}
        onKeyDown={(event) => {
          if (event.key !== 'Tab' || submittedCode != null) return
          event.preventDefault()
          const target = event.currentTarget
          const start = target.selectionStart
          const end = target.selectionEnd
          const updated = `${code.slice(0, start)}  ${code.slice(end)}`
          setCode(updated)
          requestAnimationFrame(() => {
            target.selectionStart = start + 2
            target.selectionEnd = start + 2
          })
        }}
        spellCheck={false}
        maxLength={20000}
        placeholder="Write your solution here…"
        className="mt-3 min-h-72 w-full resize-y rounded-xl border border-slate-800 bg-slate-900 p-4 font-mono text-xs leading-5 text-slate-100 outline-none placeholder:text-slate-500 focus:border-indigo-400"
      />

      {error && (
        <p role="alert" className="mt-3 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
          {error}
        </p>
      )}
      {!submittedCode && (
        <div className="mt-4 flex justify-end">
          <button
            type="button"
            disabled={busy || !code.trim()}
            onClick={() => void submit()}
            className="h-10 rounded-xl bg-indigo-600 px-5 text-xs font-semibold text-white transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {busy ? 'Reviewing…' : 'Submit solution'}
          </button>
        </div>
      )}

      {review && (
        <div className="mt-5 border-t border-slate-100 pt-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-sm font-semibold text-slate-900">AI code review</h3>
            <span className="rounded-full bg-indigo-50 px-3 py-1 text-xs font-semibold text-indigo-700">
              Overall {review.overallScore}/100
            </span>
          </div>
          <div className="mt-3 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
            {[
              ['Correctness', review.correctness],
              ['Reasoning', review.reasoning],
              ['Edge cases', review.edgeCases],
              ['Code quality', review.codeQuality],
            ].map(([label, score]) => (
              <div key={label} className="rounded-xl border border-slate-200 bg-slate-50 p-2.5 text-center">
                <p className="text-[11px] text-slate-500">{label}</p>
                <p className="mt-1 text-sm font-bold text-slate-900">{score}/100</p>
              </div>
            ))}
          </div>
          <p className="mt-3 text-xs leading-5 text-slate-700">{review.feedback}</p>
          <p className="mt-2 text-xs text-slate-500">
            Complexity: time {review.timeComplexity} · space {review.spaceComplexity}
          </p>
          {review.improvements.length > 0 && (
            <ul className="mt-3 list-disc space-y-1 pl-5 text-xs leading-5 text-amber-800">
              {review.improvements.map((item, index) => (
                <li key={`${index}-${item}`}>{item}</li>
              ))}
            </ul>
          )}
          {review.strengths.length > 0 && (
            <ul className="mt-3 list-disc space-y-1 pl-5 text-xs leading-5 text-emerald-700">
              {review.strengths.map((item, index) => (
                <li key={`${index}-${item}`}>{item}</li>
              ))}
            </ul>
          )}
        </div>
      )}
    </section>
  )
}
