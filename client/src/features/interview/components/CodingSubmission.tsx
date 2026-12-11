import { useRef, useState } from 'react'
import type { CodingProblemExample } from '../../../types/interview.types'
import { errorMessage } from '../../../services/api'
import { runCodeSolution, submitCodeSolution } from '../interview.service'
import type { CodeReview, CodingRunReport } from '../interview.service'

const LANGUAGES = [
  ['javascript', 'JavaScript'],
  ['typescript', 'TypeScript'],
  ['python', 'Python'],
  ['c', 'C'],
  ['java', 'Java'],
  ['cpp', 'C++'],
  ['csharp', 'C#'],
  ['go', 'Go'],
  ['rust', 'Rust'],
] as const

type Language = (typeof LANGUAGES)[number][0]

const MAX_CUSTOM_TESTS = 5

const STARTER_CODE: Record<Language, string> = {
  javascript: "const fs = require('fs')\nconst input = fs.readFileSync(0, 'utf8').trim().split(/\\s+/)\n\n// Parse input and print the required output.\n",
  typescript: "import * as fs from 'node:fs'\nconst input = fs.readFileSync(0, 'utf8').trim().split(/\\s+/)\n\n// Parse input and print the required output.\n",
  python: "import sys\n\ndata = sys.stdin.read().strip().split()\n# Parse input and print the required output.\n",
  c: '#include <stdio.h>\n\nint main(void) {\n    // Parse input and print the required output.\n    return 0;\n}\n',
  java: 'import java.util.*;\n\npublic class Main {\n    public static void main(String[] args) {\n        Scanner scanner = new Scanner(System.in);\n        // Parse input and print the required output.\n    }\n}\n',
  cpp: '#include <bits/stdc++.h>\nusing namespace std;\n\nint main() {\n    ios::sync_with_stdio(false);\n    cin.tie(nullptr);\n    // Parse input and print the required output.\n    return 0;\n}\n',
  csharp: 'using System;\n\nclass Program {\n    static void Main() {\n        var input = Console.In.ReadToEnd();\n        // Parse input and print the required output.\n    }\n}\n',
  go: 'package main\n\nimport (\n    "fmt"\n    "io"\n    "os"\n)\n\nfunc main() {\n    input, _ := io.ReadAll(os.Stdin)\n    _ = input\n    fmt.Println()\n}\n',
  rust: 'use std::io::{self, Read};\n\nfn main() {\n    let mut input = String::new();\n    io::stdin().read_to_string(&mut input).unwrap();\n    // Parse input and print the required output.\n}\n',
}

type CustomTest = { id: number; input: string; expectedOutput: string }

type Props = {
  questionId: string
  examples: CodingProblemExample[]
  hiddenTestCount: number
  savedCode?: string | null
  savedLanguage?: string | null
  review?: CodeReview | null
  onSubmitted: (code: string, language: string, review: CodeReview) => void
}

function TestResult({
  result,
  expectedOutput,
}: {
  result: CodingRunReport['sampleResults'][number] | undefined
  expectedOutput?: string
}) {
  if (!result) return null
  return (
    <div
      className={`mt-3 rounded-lg border p-3 ${
        result.passed ? 'border-emerald-500/40 bg-emerald-950/30' : 'border-red-500/40 bg-red-950/30'
      }`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className={`text-xs font-semibold ${result.passed ? 'text-emerald-300' : 'text-red-300'}`}>
          {result.passed ? `Accepted (${result.verdict})` : result.verdict}
        </p>
      </div>
      <div className="mt-2 grid gap-2 sm:grid-cols-2">
        <div>
          <p className="text-[10px] font-semibold uppercase text-slate-400">Your output</p>
          <pre className="mt-1 max-h-28 overflow-auto whitespace-pre-wrap wrap-break-words rounded bg-slate-900 p-2 font-mono text-[11px] text-slate-200">
            {result.stdout || '(empty)'}
          </pre>
        </div>
        {expectedOutput !== undefined && expectedOutput.trim() !== '' && (
          <div>
            <p className="text-[10px] font-semibold uppercase text-slate-400">Expected</p>
            <pre className="mt-1 max-h-28 overflow-auto whitespace-pre-wrap wrap-break-words rounded bg-slate-900 p-2 font-mono text-[11px] text-slate-200">
              {expectedOutput}
            </pre>
          </div>
        )}
      </div>
      {result.diagnostic && (
        <pre className="mt-2 max-h-36 overflow-auto whitespace-pre-wrap wrap-break-words rounded bg-slate-900 p-2 font-mono text-[11px] text-red-200">
          {result.diagnostic}
        </pre>
      )}
    </div>
  )
}

export function CodingSubmission({
  questionId,
  examples,
  hiddenTestCount,
  savedCode,
  savedLanguage,
  review,
  onSubmitted,
}: Props) {
  const initialLanguage = LANGUAGES.some(([key]) => key === savedLanguage)
    ? (savedLanguage as Language)
    : 'python'
  const [language, setLanguage] = useState<Language>(initialLanguage)
  const [code, setCode] = useState(savedCode ?? STARTER_CODE[initialLanguage])
  const [submittedCode, setSubmittedCode] = useState(savedCode ?? null)
  const [customTests, setCustomTests] = useState<CustomTest[]>([])
  const [activeGroup, setActiveGroup] = useState<'samples' | 'custom'>('samples')
  const [sampleIndex, setSampleIndex] = useState(0)
  const [customIndex, setCustomIndex] = useState(0)
  const [busy, setBusy] = useState<'run' | 'submit' | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [runReport, setRunReport] = useState<CodingRunReport | null>(null)
  const gutterRef = useRef<HTMLDivElement>(null)

  function updateCode(value: string) {
    setCode(value)
    setRunReport(null)
    setError(null)
  }

  function changeLanguage(value: string) {
    const nextLanguage = value as Language
    if (!code.trim() || code === STARTER_CODE[language]) setCode(STARTER_CODE[nextLanguage])
    setLanguage(nextLanguage)
    setRunReport(null)
    setError(null)
  }

  function updateCustomTest(id: number, field: 'input' | 'expectedOutput', value: string) {
    setCustomTests((current) => current.map((test) => (test.id === id ? { ...test, [field]: value } : test)))
    setRunReport(null)
  }

  async function runTests() {
    if (!code.trim() || busy || submittedCode != null) return
    setBusy('run')
    setError(null)
    try {
      const result = await runCodeSolution({
        questionId,
        language,
        code,
        customTestCases: customTests.map(({ input, expectedOutput }) => ({ input, expectedOutput })),
      })
      setRunReport(result)
    } catch (e) {
      setError(errorMessage(e, 'Could not run these tests.'))
    } finally {
      setBusy(null)
    }
  }

  async function submit() {
    if (!code.trim() || busy || submittedCode != null) return
    setBusy('submit')
    setError(null)
    try {
      const result = await submitCodeSolution({ questionId, language, code })
      setRunReport(result.tests)
      setSubmittedCode(code)
      onSubmitted(code, language, result.evaluation)
    } catch (e) {
      setError(errorMessage(e, 'Could not submit this solution.'))
    } finally {
      setBusy(null)
    }
  }

  function addCustomTest() {
    if (customTests.length >= MAX_CUSTOM_TESTS) return
    const seed = examples[0]
    const next = [
      ...customTests,
      { id: Date.now(), input: seed?.input ?? '', expectedOutput: seed?.output ?? '' },
    ]
    setCustomTests(next)
    setCustomIndex(next.length - 1)
    setActiveGroup('custom')
    setRunReport(null)
  }

  const activeExample = examples[sampleIndex]
  const selectedCustom = customTests[customIndex]
  const sampleResult = runReport?.sampleResults[sampleIndex]
  const customResult = runReport?.customResults[customIndex]
  const isBusy = busy !== null
  const lines = code.split('\n')

  return (
    <section className="min-w-0 overflow-hidden rounded-2xl border border-slate-800 bg-slate-950 text-slate-100 shadow-[0_1px_2px_rgba(15,23,42,0.12)]">
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 px-4 py-3">
        <div>
          <h2 className="text-sm font-semibold text-white">Code</h2>
          <p className="mt-0.5 text-[11px] text-slate-400">Standard input / output program</p>
        </div>
        <label className="text-[11px] font-medium text-slate-300">
          Language
          <select
            value={language}
            disabled={isBusy || submittedCode != null}
            onChange={(event) => changeLanguage(event.target.value)}
            className="ml-2 h-8 rounded-lg border border-slate-700 bg-slate-900 px-2.5 text-xs text-slate-100 outline-none focus:border-indigo-400"
          >
            {LANGUAGES.map(([value, name]) => (
              <option key={value} value={value}>
                {name}
              </option>
            ))}
          </select>
        </label>
      </header>

      <div className="relative flex h-[340px] min-h-[340px] overflow-hidden bg-slate-950">
        <div
          ref={gutterRef}
          aria-hidden="true"
          className="w-11 shrink-0 select-none overflow-hidden border-r border-slate-800 bg-slate-900/70 py-3 pr-2 text-right font-mono text-[11px] leading-5 text-slate-500"
        >
          {lines.map((_, index) => (
            <span key={index} className="block">
              {index + 1}
            </span>
          ))}
        </div>
        <textarea
          aria-label="Code solution"
          value={code}
          readOnly={submittedCode != null}
          onScroll={(event) => {
            if (gutterRef.current) gutterRef.current.scrollTop = event.currentTarget.scrollTop
          }}
          onChange={(event) => updateCode(event.target.value)}
          onKeyDown={(event) => {
            if (event.key !== 'Tab' || submittedCode != null) return
            event.preventDefault()
            const target = event.currentTarget
            const start = target.selectionStart
            const end = target.selectionEnd
            const updated = `${code.slice(0, start)}  ${code.slice(end)}`
            updateCode(updated)
            requestAnimationFrame(() => {
              target.selectionStart = start + 2
              target.selectionEnd = start + 2
            })
          }}
          spellCheck={false}
          maxLength={20000}
          wrap="off"
          className="h-full min-w-0 flex-1 resize-none overflow-auto whitespace-pre bg-transparent px-3 py-3 font-mono text-xs leading-5 text-slate-100 outline-none placeholder:text-slate-500"
        />
      </div>

      <div className="border-t border-slate-800 px-4 py-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1.5" role="group" aria-label="Test case group">
            <button
              type="button"
              aria-pressed={activeGroup === 'samples'}
              onClick={() => setActiveGroup('samples')}
              className={`rounded-lg px-2.5 py-1.5 text-[11px] font-semibold transition ${
                activeGroup === 'samples' ? 'bg-slate-800 text-white' : 'text-slate-400 hover:bg-slate-900'
              }`}
            >
              Testcase ({examples.length})
            </button>
            <button
              type="button"
              aria-pressed={activeGroup === 'custom'}
              onClick={() => setActiveGroup('custom')}
              className={`rounded-lg px-2.5 py-1.5 text-[11px] font-semibold transition ${
                activeGroup === 'custom' ? 'bg-slate-800 text-white' : 'text-slate-400 hover:bg-slate-900'
              }`}
            >
              Custom ({customTests.length})
            </button>
          </div>
          <button
            type="button"
            onClick={addCustomTest}
            disabled={customTests.length >= MAX_CUSTOM_TESTS || submittedCode != null}
            className="rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1 text-[11px] font-semibold text-indigo-300 transition hover:bg-slate-800 disabled:opacity-40"
          >
            + Add test case
          </button>
        </div>

        {activeGroup === 'samples' ? (
          activeExample ? (
            <>
              <div className="mt-3 flex flex-wrap gap-1.5">
                {examples.map((_, index) => {
                  const res = runReport?.sampleResults[index]
                  return (
                    <button
                      key={index}
                      type="button"
                      aria-pressed={sampleIndex === index}
                      onClick={() => setSampleIndex(index)}
                      className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-[11px] font-medium transition ${
                        sampleIndex === index
                          ? 'bg-indigo-500/20 text-indigo-200'
                          : 'bg-slate-900 text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      {res && (
                        <span
                          className={`size-1.5 rounded-full ${res.passed ? 'bg-emerald-400' : 'bg-red-400'}`}
                        />
                      )}
                      Case {index + 1}
                    </button>
                  )
                })}
              </div>
              <div className="mt-3 grid gap-3 sm:grid-cols-2">
                <div className="min-w-0">
                  <p className="text-[10px] font-semibold uppercase text-slate-400">Input</p>
                  <pre className="mt-1 min-h-12 overflow-auto whitespace-pre-wrap wrap-break-words rounded-lg bg-slate-900 p-2.5 font-mono text-[11px] text-slate-200">
                    {activeExample.input}
                  </pre>
                </div>
                <div className="min-w-0">
                  <p className="text-[10px] font-semibold uppercase text-slate-400">Expected output</p>
                  <pre className="mt-1 min-h-12 overflow-auto whitespace-pre-wrap wrap-break-words rounded-lg bg-slate-900 p-2.5 font-mono text-[11px] text-slate-200">
                    {activeExample.output}
                  </pre>
                </div>
              </div>
              <TestResult result={sampleResult} expectedOutput={activeExample.output} />
            </>
          ) : (
            <p className="mt-3 text-xs text-slate-400">No sample cases are available for this problem.</p>
          )
        ) : selectedCustom ? (
          <>
            <div className="mt-3 flex flex-wrap items-center gap-1.5">
              {customTests.map((test, index) => {
                const res = runReport?.customResults[index]
                return (
                  <button
                    key={test.id}
                    type="button"
                    aria-pressed={customIndex === index}
                    onClick={() => setCustomIndex(index)}
                    className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-[11px] font-medium transition ${
                      customIndex === index
                        ? 'bg-indigo-500/20 text-indigo-200'
                        : 'bg-slate-900 text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    {res && (
                      <span
                        className={`size-1.5 rounded-full ${res.passed ? 'bg-emerald-400' : 'bg-red-400'}`}
                      />
                    )}
                    Case {index + 1}
                  </button>
                )
              })}
              <button
                type="button"
                disabled={submittedCode != null}
                onClick={() => {
                  setCustomTests((current) => current.filter((test) => test.id !== selectedCustom.id))
                  setCustomIndex(Math.max(0, customIndex - 1))
                  setRunReport(null)
                }}
                className="ml-auto text-[11px] text-slate-400 hover:text-red-300 disabled:opacity-40"
              >
                Remove case
              </button>
            </div>
            <div className="mt-3 grid gap-3 sm:grid-cols-2">
              <label className="min-w-0 text-[10px] font-semibold uppercase text-slate-400">
                Input
                <textarea
                  value={selectedCustom.input}
                  disabled={submittedCode != null}
                  onChange={(event) => updateCustomTest(selectedCustom.id, 'input', event.target.value)}
                  maxLength={5000}
                  className="mt-1 min-h-20 w-full resize-y rounded-lg border border-slate-800 bg-slate-900 p-2.5 font-mono text-[11px] normal-case text-slate-200 outline-none focus:border-indigo-400"
                />
              </label>
              <label className="min-w-0 text-[10px] font-semibold uppercase text-slate-400">
                Expected output (optional)
                <textarea
                  value={selectedCustom.expectedOutput}
                  disabled={submittedCode != null}
                  onChange={(event) => updateCustomTest(selectedCustom.id, 'expectedOutput', event.target.value)}
                  maxLength={2000}
                  className="mt-1 min-h-20 w-full resize-y rounded-lg border border-slate-800 bg-slate-900 p-2.5 font-mono text-[11px] normal-case text-slate-200 outline-none focus:border-indigo-400"
                />
              </label>
            </div>
            <TestResult result={customResult} expectedOutput={selectedCustom.expectedOutput} />
          </>
        ) : (
          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-lg bg-slate-900 p-3 text-xs text-slate-400">
            <span>Add custom input to test extra edge cases like on LeetCode.</span>
            <button
              type="button"
              onClick={addCustomTest}
              disabled={submittedCode != null}
              className="rounded-md bg-slate-800 px-2.5 py-1 text-[11px] font-semibold text-indigo-300 hover:bg-slate-700"
            >
              + Add Case 1
            </button>
          </div>
        )}

        {runReport && runReport.hidden.total > 0 && (
          <div
            aria-live="polite"
            className={`mt-3 flex flex-wrap items-center justify-between gap-2 rounded-lg border px-3 py-2 text-[11px] font-medium ${
              runReport.hidden.passed === runReport.hidden.total
                ? 'border-emerald-500/40 bg-emerald-950/30 text-emerald-300'
                : 'border-amber-500/40 bg-amber-950/30 text-amber-200'
            }`}
          >
            <span>
              Hidden test cases: {runReport.hidden.passed}/{runReport.hidden.total} passed
            </span>
            <span className="text-[10px] opacity-80">Inputs kept private</span>
          </div>
        )}
        <p className="mt-2.5 text-[10px] text-slate-500">
          {runReport
            ? `Total passed: ${runReport.passed}/${runReport.total} (samples + hidden).`
            : `${hiddenTestCount} hidden test case${hiddenTestCount === 1 ? '' : 's'} will also be checked.`}
          {' '}Code runs in Intervio&apos;s isolated sandbox.
        </p>
      </div>

      {runReport?.compileError && (
        <p
          role="alert"
          className="mx-4 mb-3 whitespace-pre-wrap wrap-break-words rounded-lg border border-amber-700/60 bg-amber-950/40 p-3 text-xs text-amber-200"
        >
          {runReport.compileError}
        </p>
      )}
      {error && (
        <p
          role="alert"
          className="mx-4 mb-3 whitespace-pre-wrap wrap-break-words rounded-lg border border-red-800 bg-red-950/40 p-3 text-xs text-red-200"
        >
          {error}
        </p>
      )}

      {!submittedCode && (
        <div className="flex flex-wrap justify-end gap-2 border-t border-slate-800 px-4 py-3">
          <button
            type="button"
            disabled={isBusy || !code.trim()}
            onClick={() => void runTests()}
            className="h-9 rounded-lg border border-slate-700 px-3.5 text-xs font-semibold text-slate-200 transition hover:bg-slate-900 disabled:opacity-40"
          >
            {busy === 'run' ? 'Running…' : 'Run tests'}
          </button>
          <button
            type="button"
            disabled={isBusy || !code.trim()}
            onClick={() => void submit()}
            className="h-9 rounded-lg bg-indigo-600 px-4 text-xs font-semibold text-white transition hover:bg-indigo-500 disabled:opacity-40"
          >
            {busy === 'submit' ? 'Checking…' : 'Submit solution'}
          </button>
        </div>
      )}

      {review && (
        <div className="border-t border-slate-800 bg-white p-4 text-slate-900">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-sm font-semibold">AI code review</h3>
            <span className="rounded-full bg-indigo-50 px-3 py-1 text-xs font-semibold text-indigo-700">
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
              <div key={label} className="rounded-lg border border-slate-200 bg-slate-50 p-2 text-center">
                <p className="text-[10px] text-slate-500">{label}</p>
                <p className="mt-1 text-sm font-bold">{score}/100</p>
              </div>
            ))}
          </div>
          <p className="mt-3 text-xs leading-5 text-slate-700">{review.feedback}</p>
          <p className="mt-2 text-xs text-slate-500">
            Complexity: time {review.timeComplexity} · space {review.spaceComplexity}
          </p>
          {review.improvements.length > 0 && (
            <ul className="mt-3 list-disc space-y-1 pl-5 text-xs text-amber-800">
              {review.improvements.map((item, index) => (
                <li key={`${index}-${item}`}>{item}</li>
              ))}
            </ul>
          )}
          {review.strengths.length > 0 && (
            <ul className="mt-3 list-disc space-y-1 pl-5 text-xs text-emerald-700">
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
