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
    <section className="rounded-xl border border-slate-700 bg-slate-800 p-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-sm font-bold text-white">Solution editor</h2>
          <p className="mt-1 text-xs text-slate-400">Submit code for AI static review.</p>
        </div>
        <label className="text-xs text-slate-300">
          Language
          <select
            value={language}
            disabled={busy || submittedCode != null}
            onChange={(event) => setLanguage(event.target.value)}
            className="ml-2 h-8 rounded-md border border-slate-600 bg-slate-900 px-2 text-xs text-white"
          >
            {LANGUAGES.map(([value, name]) => <option key={value} value={value}>{name}</option>)}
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
        className="mt-3 min-h-72 w-full resize-y rounded-lg border border-slate-600 bg-[#08111f] p-4 font-mono text-xs leading-5 text-slate-100 outline-none placeholder:text-slate-500 focus:border-blue-400"
      />
      <p className="mt-2 rounded-md border border-amber-500/20 bg-amber-500/5 px-3 py-2 text-xs leading-5 text-amber-200">
        Run Code is not available yet. Submissions are reviewed by AI using static reasoning only; code is not executed and no tests are run.
      </p>

      {error && <p role="alert" className="mt-3 text-xs text-red-300">{error}</p>}
      {!submittedCode && (
        <div className="mt-3 flex flex-wrap justify-end gap-2">
          <button
            type="button"
            disabled
            title="A secure code execution sandbox is not available yet."
            className="h-9 cursor-not-allowed rounded-md bg-slate-700 px-4 text-xs font-medium text-slate-400"
          >
            Run Code · unavailable
          </button>
          <button
            type="button"
            disabled={busy || !code.trim()}
            onClick={() => void submit()}
            className="h-9 rounded-md bg-blue-500 px-4 text-xs font-semibold text-white hover:bg-blue-400 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {busy ? 'Reviewing…' : 'Submit Solution'}
          </button>
        </div>
      )}

      {review && (
        <div className="mt-4 border-t border-slate-700 pt-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-sm font-bold text-white">AI static review</h3>
            <span className="rounded-full bg-blue-500/15 px-3 py-1 text-xs font-semibold text-blue-200">
              Overall {review.overallScore}/100
            </span>
          </div>
          <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
            {[
              ['Correctness', review.correctness],
              ['Reasoning', review.reasoning],
              ['Edge cases', review.edgeCases],
              ['Code quality', review.codeQuality],
            ].map(([label, score]) => (
              <div key={label} className="rounded-md bg-slate-900 p-2 text-center">
                <p className="text-[10px] text-slate-400">{label}</p>
                <p className="mt-1 text-sm font-bold text-white">{score}/100</p>
              </div>
            ))}
          </div>
          <p className="mt-3 text-xs leading-5 text-slate-300">{review.feedback}</p>
          <p className="mt-2 text-xs text-slate-400">
            Complexity estimate: time {review.timeComplexity} · space {review.spaceComplexity}
          </p>
          {review.improvements.length > 0 && (
            <ul className="mt-3 list-disc space-y-1 pl-5 text-xs leading-5 text-amber-200">
              {review.improvements.map((item, index) => <li key={`${index}-${item}`}>{item}</li>)}
            </ul>
          )}
          {review.strengths.length > 0 && (
            <ul className="mt-3 list-disc space-y-1 pl-5 text-xs leading-5 text-emerald-200">
              {review.strengths.map((item, index) => <li key={`${index}-${item}`}>{item}</li>)}
            </ul>
          )}
        </div>
      )}
    </section>
  )
}
