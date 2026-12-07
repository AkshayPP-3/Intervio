import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Button } from '../../components/ui/Button'
import { errorMessage } from '../../services/api'
import {
  MAX_QUESTIONS,
  MIN_QUESTIONS,
  PRACTICE_CATEGORIES,
  evaluatePracticeAnswers,
  generatePracticeQuestions,
} from './practice.service'
import type { PracticeQuestion, PracticeResult, PracticeTopic } from './practice.service'

type Screen = 'setup' | 'test' | 'results'

export function Practice() {
  const navigate = useNavigate()
  const [screen, setScreen] = useState<Screen>('setup')
  const [categoryKey, setCategoryKey] = useState<string | null>(PRACTICE_CATEGORIES[0]?.key ?? null)
  const [topicKey, setTopicKey] = useState<string | null>(null)
  const [questionCount, setQuestionCount] = useState(MIN_QUESTIONS)
  const [questions, setQuestions] = useState<PracticeQuestion[]>([])
  const [answers, setAnswers] = useState<Record<string, string>>({})
  const [results, setResults] = useState<PracticeResult[]>([])
  const [currentIndex, setCurrentIndex] = useState(0)
  const [busy, setBusy] = useState<'generating' | 'evaluating' | null>(null)
  const [error, setError] = useState<string | null>(null)

  const category = PRACTICE_CATEGORIES.find((item) => item.key === categoryKey)
  const selectedTopic: PracticeTopic | undefined = category?.groups
    .flatMap((item) => item.topics)
    .find((item) => item.key === topicKey)
  const currentQuestion = questions[currentIndex]
  const averageScore = results.length
    ? results.reduce((total, result) => total + result.score, 0) / results.length
    : 0

  async function startTest() {
    if (!category || !selectedTopic || busy) {
      setError('Choose a subject and topic before starting.')
      return
    }

    setBusy('generating')
    setError(null)
    try {
      const generated = await generatePracticeQuestions(selectedTopic.topic, questionCount)
      if (
        generated.length !== questionCount ||
        generated.some((item) => !item.id || !item.question.trim())
      ) {
        throw new Error(`Intervio did not return exactly ${questionCount} valid questions. Please try again.`)
      }

      setQuestions(generated)
      setAnswers(Object.fromEntries(generated.map((item) => [item.id, ''])))
      setResults([])
      setCurrentIndex(0)
      setScreen('test')
    } catch (e) {
      setError(errorMessage(e, 'Could not prepare your practice test. Please try again.'))
    } finally {
      setBusy(null)
    }
  }

  async function submitTest() {
    if (!category || !selectedTopic || questions.length === 0 || busy) return

    setBusy('evaluating')
    setError(null)
    try {
      const evaluated = await evaluatePracticeAnswers(
        selectedTopic.topic,
        questions.map((item) => ({
          question: item.question,
          userAnswer: answers[item.id] ?? '',
        })),
      )
      if (
        evaluated.length !== questions.length ||
        evaluated.some((item) => !item.idealAnswer.trim() || !item.feedback.trim())
      ) {
        throw new Error('Intervio could not review every answer. Please submit the test again.')
      }

      setResults(evaluated)
      setScreen('results')
    } catch (e) {
      setError(errorMessage(e, 'Could not review your answers. Please try again.'))
    } finally {
      setBusy(null)
    }
  }

  function chooseAnotherTopic() {
    setScreen('setup')
    setTopicKey(null)
    setQuestions([])
    setAnswers({})
    setResults([])
    setCurrentIndex(0)
    setError(null)
  }

  const page = 'mx-auto w-full max-w-6xl px-4 py-6 md:px-6'

  return (
    <div className={page}>
      <div className="mb-6 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900">
            {screen === 'setup' ? 'Practice by topic' : screen === 'test' ? 'Practice test' : 'Practice review'}
          </h1>
          <p className="mt-1 text-xs text-slate-500">
            {screen === 'setup'
              ? 'Pick a subject, a topic and the number of questions.'
              : `${category?.label ?? ''} · ${selectedTopic?.label ?? ''}`}
          </p>
        </div>
        {screen !== 'setup' && (
          <Button variant="secondary" size="sm" onClick={() => navigate('/dashboard')}>
            Exit practice
          </Button>
        )}
      </div>

      {error && (
        <p role="alert" className="mb-4 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-700">
          {error}
        </p>
      )}

      {screen === 'setup' && (
        <div className="grid gap-5 xl:grid-cols-[260px_minmax(0,1fr)]">
          <section className="h-fit rounded-2xl border border-slate-200/90 bg-white p-4 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
            <h2 className="px-1 text-xs font-semibold text-slate-700">1. Subject</h2>
            <div className="mt-2.5 grid grid-cols-1 gap-1.5">
              {PRACTICE_CATEGORIES.map((item) => {
                const active = categoryKey === item.key
                return (
                  <button
                    key={item.key}
                    type="button"
                    aria-pressed={active}
                    onClick={() => {
                      setCategoryKey(item.key)
                      setTopicKey(null)
                    }}
                    className={`flex w-full min-w-0 items-center gap-3 rounded-xl px-3 py-2.5 text-left transition ${
                      active
                        ? 'bg-indigo-50 text-indigo-700'
                        : 'text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    <span aria-hidden="true" className="text-base">{item.icon}</span>
                    <span className="min-w-0 flex-1">
                      <span className={`block wrap-break-words text-xs ${active ? 'font-semibold' : 'font-medium'}`}>{item.label}</span>
                      <span className="mt-0.5 block whitespace-normal wrap-break-words text-[11px] leading-4 text-slate-500">
                        {item.description}
                      </span>
                    </span>
                  </button>
                )
              })}
            </div>
          </section>

          <div className="space-y-4">
            <section className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-sm font-semibold text-slate-900">2. Topic</h2>
                  <p className="mt-0.5 text-xs text-slate-500">
                    {category ? `Select a topic under ${category.label}.` : 'Choose a subject first.'}
                  </p>
                </div>
                {selectedTopic && (
                  <span className="rounded-full border border-indigo-200 bg-indigo-50 px-3 py-1 text-xs font-medium text-indigo-700">
                    {selectedTopic.label}
                  </span>
                )}
              </div>

              {category ? (
                <div className="mt-4 space-y-4">
                  {category.groups.map((topicGroup) => (
                    <div key={topicGroup.key}>
                      <h3 className="mb-2 text-[11px] font-semibold uppercase tracking-wide text-slate-400">
                        {topicGroup.label}
                      </h3>
                      <div className="flex flex-wrap gap-2">
                        {topicGroup.topics.map((topic) => (
                          <button
                            key={topic.key}
                            type="button"
                            aria-pressed={topicKey === topic.key}
                            onClick={() => setTopicKey(topic.key)}
                            className={`rounded-xl border px-3 py-2 text-xs font-medium transition ${
                              topicKey === topic.key
                                ? 'border-indigo-600 bg-indigo-600 text-white shadow-2xs'
                                : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300 hover:bg-slate-50'
                            }`}
                          >
                            {topic.label}
                          </button>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="mt-4 rounded-xl border border-dashed border-slate-200 px-4 py-8 text-center text-xs text-slate-500">
                  Select a subject on the left to browse its topics.
                </p>
              )}
            </section>

            <section className="flex flex-wrap items-end justify-between gap-5 rounded-2xl border border-slate-200/90 bg-white p-5 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
              <div className="min-w-0 w-full flex-1 sm:min-w-64">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <h2 className="text-sm font-semibold text-slate-900">3. Questions</h2>
                    <p className="mt-0.5 text-xs text-slate-500">
                      Choose between {MIN_QUESTIONS} and {MAX_QUESTIONS} questions.
                    </p>
                  </div>
                  <input
                    type="number"
                    min={MIN_QUESTIONS}
                    max={MAX_QUESTIONS}
                    step={1}
                    value={questionCount}
                    aria-label="Number of questions"
                    onChange={(event) => {
                      const value = event.currentTarget.valueAsNumber
                      if (Number.isFinite(value)) {
                        setQuestionCount(Math.max(MIN_QUESTIONS, Math.min(MAX_QUESTIONS, Math.round(value))))
                      }
                    }}
                    className="h-9 w-16 rounded-xl border border-slate-200 bg-slate-50 px-2 text-center text-sm font-semibold text-slate-900 outline-none focus:border-indigo-500 focus:bg-white"
                  />
                </div>
                <input
                  type="range"
                  min={MIN_QUESTIONS}
                  max={MAX_QUESTIONS}
                  step={1}
                  value={questionCount}
                  aria-label="Adjust question count"
                  onChange={(event) => setQuestionCount(Number(event.currentTarget.value))}
                  className="mt-4 w-full accent-indigo-600"
                />
                <div className="flex justify-between text-[11px] text-slate-400">
                  <span>{MIN_QUESTIONS}</span>
                  <span>{MAX_QUESTIONS}</span>
                </div>
              </div>
              <Button
                disabled={!selectedTopic || busy !== null}
                loading={busy === 'generating'}
                onClick={() => void startTest()}
              >
                {busy === 'generating' ? 'Preparing test…' : `Start ${questionCount}-question test`}
              </Button>
            </section>
          </div>
        </div>
      )}

      {screen === 'test' && currentQuestion && (
        <section className="mx-auto max-w-3xl rounded-2xl border border-slate-200/90 bg-white p-6 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span className="text-xs font-semibold text-indigo-600">
              Question {currentIndex + 1} of {questions.length}
            </span>
            <span className="rounded-full bg-slate-100 px-3 py-1 text-[11px] font-medium text-slate-600">
              {Object.values(answers).filter((answer) => answer.trim()).length} answered
            </span>
          </div>

          <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-slate-100">
            <div
              className="h-full rounded-full bg-teal-500 transition-all duration-300"
              style={{ width: `${((currentIndex + 1) / questions.length) * 100}%` }}
            />
          </div>

          <nav aria-label="Test questions" className="mt-4 flex flex-wrap gap-1.5">
            {questions.map((item, index) => (
              <button
                key={item.id}
                type="button"
                aria-label={`Go to question ${index + 1}${answers[item.id]?.trim() ? ', answered' : ', unanswered'}`}
                aria-current={currentIndex === index ? 'step' : undefined}
                onClick={() => setCurrentIndex(index)}
                className={`size-8 rounded-lg border text-xs font-semibold transition ${
                  currentIndex === index
                    ? 'border-indigo-600 bg-indigo-600 text-white'
                    : answers[item.id]?.trim()
                      ? 'border-teal-200 bg-teal-50 text-teal-700'
                      : 'border-slate-200 bg-white text-slate-500 hover:bg-slate-50'
                }`}
              >
                {index + 1}
              </button>
            ))}
          </nav>

          <div className="mt-5">
            <p className="text-base font-semibold leading-7 text-slate-900">{currentQuestion.question}</p>
            <label htmlFor="practice-answer" className="mt-5 block text-xs font-semibold text-slate-700">
              Your answer
            </label>
            <textarea
              id="practice-answer"
              value={answers[currentQuestion.id] ?? ''}
              onChange={(event) => {
                const questionId = currentQuestion.id
                const answer = event.currentTarget.value
                setAnswers((previous) => ({ ...previous, [questionId]: answer }))
              }}
              maxLength={5000}
              rows={7}
              placeholder="Write your answer here. Leave blank if unsure—ideal answers appear after submitting."
              className="mt-2 w-full resize-y rounded-xl border border-slate-200 bg-slate-50/50 p-3.5 text-sm leading-6 text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-indigo-500 focus:bg-white"
            />
          </div>

          <div className="mt-5 flex flex-wrap items-center justify-between gap-2">
            <Button
              variant="secondary"
              disabled={currentIndex === 0 || busy !== null}
              onClick={() => setCurrentIndex((index) => Math.max(0, index - 1))}
            >
              Previous
            </Button>
            {currentIndex < questions.length - 1 ? (
              <Button onClick={() => setCurrentIndex((index) => Math.min(questions.length - 1, index + 1))}>
                Next question
              </Button>
            ) : (
              <Button loading={busy === 'evaluating'} disabled={busy !== null} onClick={() => void submitTest()}>
                {busy === 'evaluating' ? 'Reviewing answers…' : 'Submit & see answers'}
              </Button>
            )}
          </div>
          {busy === 'evaluating' && (
            <p role="status" className="mt-3 text-center text-xs text-indigo-600">
              Intervio is preparing ideal answers and feedback for every question…
            </p>
          )}
        </section>
      )}

      {screen === 'results' && (
        <div className="mx-auto max-w-4xl">
          <section className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-200/90 bg-white p-5 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
            <div>
              <p className="text-xs font-semibold text-teal-600">Practice complete</p>
              <h2 className="mt-1 text-lg font-bold text-slate-900">
                {category?.label} · {selectedTopic?.label}
              </h2>
              <p className="mt-0.5 text-xs text-slate-500">{results.length} questions reviewed</p>
            </div>
            <div className="rounded-xl border border-indigo-100 bg-indigo-50/70 px-5 py-3 text-center">
              <p className="text-2xl font-bold text-indigo-700">
                {averageScore.toFixed(1)}
                <span className="text-sm font-medium text-indigo-400">/10</span>
              </p>
              <p className="text-[11px] font-medium text-indigo-600">Average score</p>
            </div>
          </section>

          <div className="mt-4 space-y-3">
            {results.map((result, index) => (
              <article
                key={`${index}-${result.question}`}
                className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-[0_1px_2px_rgba(15,23,42,0.03)]"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <h3 className="text-xs font-semibold text-indigo-600">Question {index + 1}</h3>
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                      result.score >= 7
                        ? 'bg-emerald-50 text-emerald-700'
                        : result.score >= 4
                          ? 'bg-amber-50 text-amber-700'
                          : 'bg-red-50 text-red-700'
                    }`}
                  >
                    {result.score}/10
                  </span>
                </div>
                <p className="mt-2 text-sm font-semibold leading-6 text-slate-900">{result.question}</p>
                <div className="mt-4 grid gap-3 md:grid-cols-2">
                  <div className="rounded-xl border border-slate-200/80 bg-slate-50/70 p-3.5">
                    <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">Your answer</p>
                    <p className="mt-1.5 whitespace-pre-wrap text-xs leading-5 text-slate-700">
                      {result.userAnswer.trim() || 'No answer entered.'}
                    </p>
                  </div>
                  <div className="rounded-xl border border-emerald-200/80 bg-emerald-50/50 p-3.5">
                    <p className="text-[11px] font-semibold uppercase tracking-wide text-teal-700">
                      Expected detailed answer
                    </p>
                    <p className="mt-1.5 whitespace-pre-wrap text-xs leading-5 text-slate-800">{result.idealAnswer}</p>
                  </div>
                </div>
                <p className="mt-3 rounded-xl border border-amber-200/70 bg-amber-50/60 px-3.5 py-2.5 text-xs leading-5 text-slate-700">
                  <span className="font-semibold text-amber-900">Where to improve: </span>
                  {result.feedback}
                </p>
              </article>
            ))}
          </div>

          <div className="mt-5 flex flex-wrap justify-end gap-2">
            <Button variant="secondary" onClick={chooseAnotherTopic}>
              Choose another topic
            </Button>
            <Button onClick={() => void startTest()} disabled={busy !== null} loading={busy === 'generating'}>
              {busy === 'generating' ? 'Preparing…' : 'Practice this topic again'}
            </Button>
          </div>
        </div>
      )}
    </div>
  )
}
