import { useCallback, useEffect, useRef, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { AnswerInput } from '../components/AnswerInput'
import { CameraPanel } from '../components/CameraPanel'
import { CodingProblemPanel } from '../components/CodingProblemPanel'
import { buildCodingSpokenText } from '../interview.service'
import { CodingSubmission } from '../components/CodingSubmission'
import { QuestionDisplay } from '../components/QuestionDisplay'
import { ResultView } from '../components/ResultView'
import { useSpeech } from '../hooks/useSpeech'
import {
  SKIP_TEXT,
  cancelInterview,
  createInterview,
  evaluateInterview,
  getAnswer,
  getEvaluation,
  getInterview,
  loadDraft,
  localeFor,
  parseCodeReview,
  saveAnswer,
  saveDraft,
  updateInterviewRound,
} from '../interview.service'
import type { CodeReview, Evaluation, InterviewDetail, Question } from '../interview.service'

type Phase = 'loading' | 'error' | 'intro' | 'transition' | 'room' | 'evaluating' | 'results' | 'cancelled'

const MAX_ANSWER = 5000
const fmtTime = (s: number) => `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`
const errMsg = (e: unknown, fallback: string) => (e instanceof Error ? e.message : fallback)

const primaryBtn =
  'h-10 rounded-xl bg-indigo-600 px-5 text-xs font-semibold text-white shadow-xs transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-50'
const secondaryBtn =
  'h-10 rounded-xl border border-slate-200 bg-white px-4 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50'

export function InterviewRoom() {
  const { interviewId } = useParams<{ interviewId: string }>()
  const navigate = useNavigate()

  const [phase, setPhase] = useState<Phase>('loading')
  const [loadError, setLoadError] = useState<string | null>(null)
  const [reloadKey, setReloadKey] = useState(0)

  const [interview, setInterview] = useState<InterviewDetail | null>(null)
  const [questions, setQuestions] = useState<Question[]>([])
  const [currentRoundId, setCurrentRoundId] = useState<string | null>(null)
  const [answers, setAnswers] = useState<Record<string, string>>({})
  const [evaluation, setEvaluation] = useState<Evaluation | null>(null)
  const [codingReview, setCodingReview] = useState<CodeReview | null>(null)

  const [idx, setIdx] = useState(0)
  const [draft, setDraft] = useState('')
  const [saving, setSaving] = useState(false)
  const [busyRetake, setBusyRetake] = useState(false)
  const [actionError, setActionError] = useState<string | null>(null)
  const [needsEvaluation, setNeedsEvaluation] = useState(false)

  const [elapsed, setElapsed] = useState(0)
  const [remainingSeconds, setRemainingSeconds] = useState<number | null>(null)
  const [autoRead, setAutoRead] = useState(true)
  const [menuOpen, setMenuOpen] = useState(false)
  const [reaction, setReaction] = useState<{
    questionId: string
    text: string
    nextIdx: number | null
    followUpQuestionText: string | null
  } | null>(null)
  const menuRef = useRef<HTMLDivElement>(null)
  const micStartDraftRef = useRef('')
  const micQuestionIdRef = useRef<string | undefined>(undefined)
  const finishingRoundRef = useRef(false)
  const finishRoundRef = useRef<() => Promise<void>>(async () => undefined)

  const language = interview?.language ?? 'English'
  const locale = localeFor(interview?.language)
  const activeRound =
    interview?.rounds.find((round) => round.id === currentRoundId) ??
    interview?.rounds.find((round) => round.status === 'IN_PROGRESS') ??
    null
  const roundQuestions = activeRound
    ? questions.filter((item) => item.roundId === activeRound.id)
    : questions
  const question = roundQuestions[idx]
  const answered = question ? answers[question.id] : undefined
  const isAnswered = answered !== undefined
  const answeredCount = roundQuestions.filter((q) => answers[q.id] !== undefined).length
  const allAnswered = roundQuestions.length > 0 && answeredCount === roundQuestions.length

  const savingRef = useRef(saving)
  const isAnsweredRef = useRef(isAnswered)
  const questionIdRef = useRef(question?.id)
  useEffect(() => {
    savingRef.current = saving
    isAnsweredRef.current = isAnswered
    questionIdRef.current = question?.id
  })

  const appendSpoken = useCallback((chunk: string) => {
    if (!chunk) return
    setDraft((d) => (d && !d.endsWith(' ') ? `${d} ${chunk}` : `${d}${chunk}`).slice(0, MAX_ANSWER))
  }, [])

  const applySarvamTranscript = useCallback((transcript: string) => {
    if (savingRef.current || isAnsweredRef.current) return
    if (!micQuestionIdRef.current || micQuestionIdRef.current !== questionIdRef.current) return
    const base = micStartDraftRef.current.trim()
    const combined = base ? `${base} ${transcript}` : transcript
    setDraft(combined.slice(0, MAX_ANSWER))
  }, [])

  const speech = useSpeech(locale, appendSpoken, {
    ttsLocale: 'en-IN',
    useSarvam: true,
    onSarvamTranscript: applySarvamTranscript,
  })
  const { speak, stopSpeaking, stopListening, startListening } = speech

  useEffect(() => {
    if (!interviewId) return
    let cancelled = false

    async function load(id: string) {
      setPhase('loading')
      setLoadError(null)
      setActionError(null)
      setNeedsEvaluation(false)
      try {
        const iv = await getInterview(id)
        if (cancelled) return
        const qs = [...iv.questions].sort((a, b) => a.order - b.order)
        if (qs.length === 0) throw new Error('This interview has no questions. Please start a new interview.')

        const map: Record<string, string> = {}
        const hasEmbeddedAnswers = qs.some((q) => q.answer !== undefined)
        if (hasEmbeddedAnswers) {
          qs.forEach((q) => {
            if (q.answer?.answerText != null) map[q.id] = q.answer.answerText
          })
        } else {
          const saved = await Promise.all(qs.map((q) => getAnswer(q.id)))
          if (cancelled) return
          saved.forEach((a, i) => {
            const q = qs[i]
            if (q && a?.answerText != null) map[q.id] = a.answerText
          })
        }

        setInterview(iv)
        setQuestions(qs)
        setAnswers(map)
        setElapsed(0)
        setCodingReview(null)

        if (iv.status === 'COMPLETED') {
          const ev = iv.evaluation ?? (await getEvaluation(iv.id).catch(() => null))
          if (cancelled) return
          setEvaluation(ev)
          setPhase('results')
          return
        }
        if (iv.status === 'CANCELLED') {
          setPhase('cancelled')
          return
        }

        if (iv.rounds.length > 0) {
          const startedRound = iv.rounds.find((round) => round.status === 'IN_PROGRESS')
          const pendingRound = iv.rounds.find((round) => round.status === 'PENDING')
          const currentRound = startedRound ?? pendingRound ?? iv.rounds[iv.rounds.length - 1]
          if (!currentRound) throw new Error('This interview has no available rounds.')
          setCurrentRoundId(currentRound.id)
          const rQs = qs.filter((q) => q.roundId === currentRound.id)
          const firstOpen = rQs.findIndex((q) => map[q.id] === undefined)
          const start = firstOpen === -1 ? Math.max(0, rQs.length - 1) : firstOpen
          setIdx(start)
          setDraft(loadDraft(rQs[start]?.id))
          setNeedsEvaluation(!startedRound && !pendingRound)
          setRemainingSeconds(
            startedRound?.startedAt && startedRound.durationSeconds != null
              ? Math.max(
                  0,
                  startedRound.durationSeconds -
                    Math.floor((Date.now() - new Date(startedRound.startedAt).getTime()) / 1000),
                )
              : currentRound.durationSeconds,
          )
          setPhase(
            startedRound
              ? 'room'
              : pendingRound && iv.rounds.some((round) => round.status === 'COMPLETED')
                ? 'transition'
                : pendingRound
                  ? 'intro'
                  : 'room',
          )
        } else {
          const firstOpen = qs.findIndex((q) => map[q.id] === undefined)
          const start = firstOpen === -1 ? qs.length - 1 : firstOpen
          setCurrentRoundId(null)
          setIdx(start)
          setDraft(loadDraft(qs[start]?.id))
          setNeedsEvaluation(firstOpen === -1)
          setPhase('room')
        }
      } catch (e) {
        if (cancelled) return
        setLoadError(errMsg(e, 'Could not load this interview.'))
        setPhase('error')
      }
    }

    void load(interviewId)
    return () => {
      cancelled = true
    }
  }, [interviewId, reloadKey])

  useEffect(() => {
    if (phase !== 'room') return
    const t = setInterval(() => setElapsed((s) => s + 1), 1000)
    return () => clearInterval(t)
  }, [phase])

  useEffect(() => {
    if (
      phase !== 'room' ||
      activeRound?.status !== 'IN_PROGRESS' ||
      !activeRound.startedAt ||
      activeRound.durationSeconds == null
    )
      return
    let expirationTriggered = false
    const updateRemaining = () => {
      const duration = activeRound.durationSeconds
      const startedAt = activeRound.startedAt
      if (duration == null || !startedAt) return
      const seconds = Math.max(
        0,
        duration - Math.floor((Date.now() - new Date(startedAt).getTime()) / 1000),
      )
      setRemainingSeconds(seconds)
      if (seconds === 0 && !expirationTriggered) {
        expirationTriggered = true
        void finishRoundRef.current()
      }
    }
    updateRemaining()
    const timer = window.setInterval(updateRemaining, 1000)
    return () => window.clearInterval(timer)
  }, [phase, activeRound?.id, activeRound?.status, activeRound?.startedAt, activeRound?.durationSeconds])

  const questionId = question?.id
  useEffect(() => {
    if (phase === 'room' && questionId && !isAnswered) saveDraft(questionId, draft)
  }, [phase, questionId, isAnswered, draft])

  useEffect(() => {
    if (phase !== 'room' || !draft.trim() || isAnswered) return
    const handler = (e: BeforeUnloadEvent) => e.preventDefault()
    window.addEventListener('beforeunload', handler)
    return () => window.removeEventListener('beforeunload', handler)
  }, [phase, draft, isAnswered])

  useEffect(() => {
    if (phase !== 'room' || !questionId || !autoRead || isAnswered) return
    const q = questions.find((x) => x.id === questionId)
    if (!q) return
    const textToSpeak = q.questionType === 'CODING' ? buildCodingSpokenText(q) : q.questionText
    const t = setTimeout(() => speak(textToSpeak), 400)
    return () => clearTimeout(t)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase, questionId])

  useEffect(() => {
    if (!menuOpen) return
    const h = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) setMenuOpen(false)
    }
    document.addEventListener('mousedown', h)
    return () => document.removeEventListener('mousedown', h)
  }, [menuOpen])

  function goTo(i: number) {
    const target = roundQuestions[i]
    if (!target || i === idx) return
    stopListening()
    stopSpeaking()
    setReaction(null)
    setActionError(null)
    setIdx(i)
    setDraft(answers[target.id] === undefined ? loadDraft(target.id) : '')
  }

  async function continueAfterReaction() {
    if (!reaction) return
    stopSpeaking()
    const nextIdx = reaction.nextIdx
    setReaction(null)
    if (nextIdx === null) {
      if (activeRound) await finishRound()
      else await runEvaluation()
      return
    }
    setIdx(nextIdx)
    setDraft(loadDraft(roundQuestions[nextIdx]?.id))
  }

  async function runEvaluation() {
    if (!interview) return
    stopListening()
    stopSpeaking()
    setPhase('evaluating')
    setActionError(null)
    try {
      const ev = await evaluateInterview(interview.id)
      const refreshedInterview = await getInterview(interview.id)
      setEvaluation(ev)
      setInterview({ ...refreshedInterview, status: 'COMPLETED' })
      setNeedsEvaluation(false)
      setPhase('results')
    } catch (e) {
      setActionError(errMsg(e, 'Evaluation failed.'))
      setNeedsEvaluation(true)
      setPhase('room')
    }
  }

  async function startInterview() {
    if (!interview || !activeRound) return
    setActionError(null)
    try {
      const started = await updateInterviewRound(interview.id, activeRound.id, 'IN_PROGRESS')
      setInterview({
        ...interview,
        rounds: interview.rounds.map((round) =>
          round.id === activeRound.id
            ? {
                ...round,
                status: 'IN_PROGRESS',
                startedAt: started.startedAt ?? round.startedAt ?? new Date().toISOString(),
              }
            : round,
        ),
      })
      setRemainingSeconds(
        started.startedAt && started.durationSeconds != null
          ? Math.max(
              0,
              started.durationSeconds -
                Math.floor((Date.now() - new Date(started.startedAt).getTime()) / 1000),
            )
          : activeRound.durationSeconds,
      )
      setPhase('room')
    } catch (e) {
      setActionError(errMsg(e, 'Could not start this round.'))
    }
  }

  async function finishRound() {
    if (!interview || !activeRound || finishingRoundRef.current) return
    finishingRoundRef.current = true
    setActionError(null)
    try {
      await updateInterviewRound(interview.id, activeRound.id, 'COMPLETED')
      const currentRounds = interview.rounds.map((round) =>
        round.id === activeRound.id ? { ...round, status: 'COMPLETED' as const } : round,
      )
      setInterview({ ...interview, rounds: currentRounds })
      setAnswers((current) => {
        const next = { ...current }
        roundQuestions.forEach((item) => {
          if (next[item.id] === undefined) next[item.id] = 'Time expired before this question was answered.'
        })
        return next
      })

      const nextRound = currentRounds.find(
        (round) => round.order > activeRound.order && round.status === 'PENDING',
      )
      if (!nextRound) {
        await runEvaluation()
        return
      }

      setCurrentRoundId(nextRound.id)
      setIdx(0)
      setDraft(loadDraft(questions.find((item) => item.roundId === nextRound.id)?.id))
      setRemainingSeconds(nextRound.durationSeconds)
      setPhase('transition')
    } catch (e) {
      setActionError(errMsg(e, 'Could not complete the current round. Please retry.'))
    } finally {
      finishingRoundRef.current = false
    }
  }
  finishRoundRef.current = finishRound

  async function submit(textOverride?: string) {
    if (!question || saving || isAnswered) return
    const text = (textOverride ?? draft).trim()
    if (!text) {
      setActionError('Please say or type an answer first.')
      return
    }
    stopListening()
    stopSpeaking()
    setSaving(true)
    setActionError(null)
    try {
      const saved = await saveAnswer(question.id, text)
      const next = { ...answers, [question.id]: saved.answerText }
      setAnswers(next)
      saveDraft(question.id, '')

      const followUpQuestion = saved.followUpQuestion
      if (followUpQuestion) {
        setQuestions((current) => {
          if (current.some((item) => item.id === followUpQuestion.id)) return current
          const shifted = current.map((item) =>
            item.roundId === followUpQuestion.roundId &&
            item.order >= followUpQuestion.order
              ? { ...item, order: item.order + 1 }
              : item,
          )
          return [...shifted, followUpQuestion].sort((a, b) => a.order - b.order)
        })
      }

      const open = roundQuestions.findIndex((q, i) => i > idx && next[q.id] === undefined)
      const anyOpen = open !== -1 ? open : roundQuestions.findIndex((q) => next[q.id] === undefined)

      if (followUpQuestion && !saved.reaction) {
        setIdx(idx + 1)
        setDraft(loadDraft(followUpQuestion.id))
        return
      }

      if (saved.reaction) {
        setReaction({
          questionId: question.id,
          text: saved.reaction,
          nextIdx: followUpQuestion ? idx + 1 : anyOpen === -1 ? null : anyOpen,
          followUpQuestionText: followUpQuestion?.questionText ?? null,
        })
        if (autoRead) speak(saved.reaction)
        return
      }

      if (anyOpen === -1) {
        setSaving(false)
        if (activeRound) await finishRound()
        else await runEvaluation()
        return
      }
      setIdx(anyOpen)
      setDraft(loadDraft(roundQuestions[anyOpen]?.id))
    } catch (e) {
      setActionError(errMsg(e, 'Could not save your answer. Please try again.'))
    } finally {
      setSaving(false)
    }
  }

  function skip() {
    if (window.confirm('Skip this question? It will be scored as unanswered and cannot be changed later.')) {
      void submit(SKIP_TEXT)
    }
  }

  async function cancelAndExit() {
    if (!interview) return
    if (!window.confirm('Cancel this interview? You will not get a score for it.')) return
    try {
      await cancelInterview(interview.id)
      navigate('/dashboard')
    } catch (e) {
      setActionError(errMsg(e, 'Could not cancel the interview.'))
      setMenuOpen(false)
    }
  }

  async function retake() {
    if (!interview) return
    setBusyRetake(true)
    setActionError(null)
    try {
      const id = await createInterview({
        title: interview.title,
        role: interview.role,
        difficulty: interview.difficulty,
        language: interview.language,
        experienceLevel: interview.experienceLevel,
        interviewStyle: interview.interviewStyle,
        roundTypes: interview.rounds.map((round) => round.roundType),
      })
      setBusyRetake(false)
      navigate(`/interviews/${id}`)
    } catch (e) {
      setActionError(errMsg(e, 'Could not create a new interview.'))
      setBusyRetake(false)
    }
  }

  if (phase === 'loading') {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50" aria-busy="true">
        <div className="text-center">
          <div className="mx-auto size-8 animate-spin rounded-full border-2 border-slate-200 border-t-indigo-600" />
          <p className="mt-3 text-xs text-slate-500">Loading your interview…</p>
        </div>
      </div>
    )
  }

  if (phase === 'error') {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 p-4">
        <div role="alert" className="max-w-sm rounded-2xl border border-red-200 bg-white p-6 text-center shadow-sm">
          <p className="text-sm font-semibold text-red-700">Could not open this interview</p>
          <p className="mt-2 text-xs text-slate-600">{loadError}</p>
          <div className="mt-4 flex justify-center gap-2">
            <button className={secondaryBtn} onClick={() => navigate('/dashboard')}>
              Dashboard
            </button>
            <button className={primaryBtn} onClick={() => setReloadKey((k) => k + 1)}>
              Try again
            </button>
          </div>
        </div>
      </div>
    )
  }

  if (phase === 'intro' && interview && activeRound) {
    const totalSeconds = interview.rounds.reduce((sum, round) => sum + (round.durationSeconds ?? 0), 0)
    return (
      <div className="mx-auto grid min-h-screen w-full max-w-5xl items-start gap-6 px-4 py-8 lg:grid-cols-[1.2fr_0.8fr]">
        <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
          <p className="text-xs font-semibold text-indigo-600">Interview setup</p>
          <h1 className="mt-1.5 text-2xl font-bold tracking-tight text-slate-900">{interview.title}</h1>
          <p className="mt-1 text-xs text-slate-500">
            {[interview.role, interview.experienceLevel, interview.interviewStyle].filter(Boolean).join(' · ')}
          </p>

          <div className="mt-5 grid gap-3 sm:grid-cols-2">
            <div className="rounded-xl border border-slate-200/80 bg-slate-50/70 p-3.5">
              <p className="text-[11px] font-medium text-slate-500">Selected rounds</p>
              <p className="mt-1 text-xl font-bold text-slate-900">{interview.rounds.length}</p>
            </div>
            <div className="rounded-xl border border-slate-200/80 bg-slate-50/70 p-3.5">
              <p className="text-[11px] font-medium text-slate-500">Estimated time</p>
              <p className="mt-1 text-xl font-bold text-teal-600">{Math.round(totalSeconds / 60)} min</p>
            </div>
          </div>

          <h2 className="mt-5 text-xs font-semibold text-slate-700">Rounds</h2>
          <ol className="mt-2.5 space-y-2">
            {interview.rounds.map((round) => (
              <li
                key={round.id}
                className="flex items-center gap-3 rounded-xl border border-slate-200/80 bg-slate-50/60 px-3.5 py-2.5"
              >
                <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-indigo-50 text-xs font-bold text-indigo-700">
                  {round.order}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-xs font-semibold text-slate-900">{round.title}</span>
                  <span className="block text-[11px] text-slate-500">
                    {round.durationSeconds ? `${Math.round(round.durationSeconds / 60)} min` : 'Untimed'}
                    {round.status === 'COMPLETED' ? ' · Completed' : ''}
                  </span>
                </span>
              </li>
            ))}
          </ol>

          {actionError && <p role="alert" className="mt-3 text-xs text-red-600">{actionError}</p>}
          <div className="mt-6 flex items-center gap-3">
            <button type="button" className={primaryBtn} onClick={() => void startInterview()}>
              Start interview
            </button>
            <button type="button" className={secondaryBtn} onClick={() => navigate('/dashboard')}>
              Back
            </button>
          </div>
        </section>

        <section className="space-y-2.5">
          <CameraPanel status="idle" autoStart={false} />
          <p className="text-[11px] text-slate-500">Camera stays private on your device and is never uploaded.</p>
        </section>
      </div>
    )
  }

  if (phase === 'transition' && activeRound) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 p-4">
        <section className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-7 text-center shadow-xs">
          <p className="text-xs font-semibold text-teal-600">Round complete</p>
          <h1 className="mt-1.5 text-xl font-bold text-slate-900">Next: {activeRound.title}</h1>
          <p className="mt-2 text-xs text-slate-500">
            Round {activeRound.order} of {interview?.rounds.length} ·{' '}
            {activeRound.durationSeconds ? `${Math.round(activeRound.durationSeconds / 60)} minutes` : 'Untimed'}
          </p>
          {actionError && <p role="alert" className="mt-3 text-xs text-red-600">{actionError}</p>}
          <button type="button" className={`${primaryBtn} mt-5`} onClick={() => void startInterview()}>
            Continue to round
          </button>
        </section>
      </div>
    )
  }

  if (phase === 'evaluating') {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 p-4" aria-busy="true">
        <div className="max-w-sm rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-xs">
          <div className="mx-auto size-9 animate-spin rounded-full border-2 border-slate-200 border-t-indigo-600" />
          <h1 className="mt-4 text-base font-bold text-slate-900">Evaluating your answers</h1>
          <p className="mt-2 text-xs leading-5 text-slate-500">
            Intervio is reviewing your technical depth, communication and confidence.
          </p>
        </div>
      </div>
    )
  }

  if (phase === 'cancelled' && interview) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 p-4">
        <div className="max-w-sm rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-xs">
          <h1 className="text-base font-bold text-slate-900">Interview cancelled</h1>
          <p className="mt-1.5 text-xs text-slate-500">{interview.title}</p>
          {actionError && <p className="mt-3 text-xs text-red-600">{actionError}</p>}
          <div className="mt-5 flex justify-center gap-2">
            <button className={secondaryBtn} onClick={() => navigate('/dashboard')}>
              Dashboard
            </button>
            <button className={primaryBtn} onClick={retake} disabled={busyRetake}>
              {busyRetake ? 'Preparing…' : 'Start again'}
            </button>
          </div>
        </div>
      </div>
    )
  }

  if (phase === 'results' && interview) {
    return (
      <ResultView
        interview={interview}
        questions={questions}
        answers={answers}
        evaluation={evaluation}
        busy={busyRetake}
        error={actionError}
        onRetake={retake}
        onDashboard={() => navigate('/dashboard')}
      />
    )
  }

  if (!interview || !question) return null

  const status = speech.speaking ? 'speaking' : speech.listening ? 'listening' : 'idle'
  const isLast = roundQuestions.findIndex((q, i) => i !== idx && answers[q.id] === undefined) === -1 && !isAnswered
  const isAssessmentRound = activeRound?.roundType === 'APTITUDE' || activeRound?.roundType === 'TECHNICAL_MCQ'
  const isCodingRound = activeRound?.roundType === 'CODING'
  const progressPct = roundQuestions.length ? (answeredCount / roundQuestions.length) * 100 : 0

  return (
    <div className="flex min-h-screen flex-col bg-slate-50">
      <header className="sticky top-0 z-20 bg-white">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-3 md:px-6">
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-semibold text-slate-900">
              {interview.title}
              {activeRound ? ` · ${activeRound.title}` : ''}
            </p>
          </div>

          <div className="flex shrink-0 flex-wrap items-center gap-3">
            <span className="text-xs font-medium text-slate-500">
              {answeredCount} of {roundQuestions.length} answered
            </span>
            <span
              className="rounded-lg bg-slate-100 px-2.5 py-1 font-mono text-xs font-medium text-slate-700"
              aria-label={remainingSeconds == null ? 'Elapsed time' : 'Round time remaining'}
            >
              {fmtTime(remainingSeconds ?? elapsed)}
            </span>
            <div ref={menuRef} className="relative">
              <button
                onClick={() => setMenuOpen((o) => !o)}
                aria-expanded={menuOpen}
                className="h-8 rounded-lg border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 transition hover:bg-slate-50"
              >
                Exit
              </button>
              {menuOpen && (
                <div className="absolute right-0 top-10 z-30 w-56 rounded-xl border border-slate-200 bg-white p-1.5 shadow-lg">
                  <button
                    onClick={() => navigate('/dashboard')}
                    className="block w-full rounded-lg px-3 py-2 text-left text-xs font-medium text-slate-800 hover:bg-slate-50"
                  >
                    Save and exit
                    <span className="block text-[11px] font-normal text-slate-500">Continue later</span>
                  </button>
                  <button
                    onClick={cancelAndExit}
                    className="block w-full rounded-lg px-3 py-2 text-left text-xs font-medium text-red-600 hover:bg-red-50"
                  >
                    Cancel interview
                    <span className="block text-[11px] font-normal text-red-500/80">End without scoring</span>
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
        <div className="h-1 w-full bg-slate-200/70">
          <div className="h-full bg-teal-500 transition-all duration-300" style={{ width: `${progressPct}%` }} />
        </div>
      </header>

      <div className="mx-auto grid w-full max-w-6xl flex-1 items-start gap-5 px-4 py-6 md:px-6 lg:grid-cols-2">
        <div className="flex min-w-0 flex-col gap-4">
          {isCodingRound ? (
            <CodingProblemPanel
              index={idx}
              question={question}
              speaking={speech.speaking}
              ttsSupported={speech.ttsSupported}
              autoRead={autoRead}
              onAutoReadChange={(v) => {
                setAutoRead(v)
                if (!v) stopSpeaking()
              }}
              onListen={(spoken) => speak(spoken)}
              onStop={stopSpeaking}
            />
          ) : (
            <QuestionDisplay
              index={idx}
              total={roundQuestions.length}
              question={question}
              speaking={speech.speaking}
              ttsSupported={speech.ttsSupported}
              voiceMissing={speech.voiceMissing}
              language={language}
              autoRead={autoRead}
              onAutoReadChange={(v) => {
                setAutoRead(v)
                if (!v) stopSpeaking()
              }}
              onListen={() => speak(question.questionText)}
              onStop={stopSpeaking}
            />
          )}

          {reaction && reaction.questionId === question.id && (
            <section
              aria-live="polite"
              className="rounded-2xl border border-indigo-200 bg-indigo-50/80 p-5"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs font-semibold text-indigo-700">Intervio feedback</p>
                {speech.ttsSupported && (
                  <button
                    type="button"
                    onClick={() => (speech.speaking ? stopSpeaking() : speak(reaction.text))}
                    className="rounded-lg border border-indigo-200 bg-white px-2.5 py-1 text-[11px] font-medium text-indigo-700 hover:bg-indigo-50"
                  >
                    {speech.speaking ? 'Stop' : 'Replay'}
                  </button>
                )}
              </div>
              <p className="mt-2 text-sm leading-6 text-slate-800">{reaction.text}</p>
              {reaction.followUpQuestionText && (
                <p className="mt-3 rounded-xl border border-indigo-200/70 bg-white p-3 text-xs leading-5 text-slate-700">
                  <span className="font-semibold text-indigo-700">Follow-up: </span>
                  {reaction.followUpQuestionText}
                </p>
              )}
              <div className="mt-4 flex justify-end">
                <button type="button" className={primaryBtn} onClick={() => void continueAfterReaction()}>
                  {reaction.nextIdx === null
                    ? activeRound && activeRound.order < interview.rounds.length
                      ? 'Finish round'
                      : 'Finish interview'
                    : 'Continue to next question'}
                </button>
              </div>
            </section>
          )}

          {!isCodingRound && <CameraPanel status={status} />}

          {roundQuestions.length > 1 && (
            <nav aria-label="Questions" className="flex flex-wrap gap-1.5">
              {roundQuestions.map((q, i) => {
                const done = answers[q.id] !== undefined
                const current = i === idx
                return (
                  <button
                    key={q.id}
                    onClick={() => goTo(i)}
                    aria-current={current ? 'step' : undefined}
                    aria-label={`Question ${i + 1}${done ? ', answered' : ''}`}
                    className={`flex size-8 items-center justify-center rounded-lg border text-xs font-semibold transition ${
                      current
                        ? 'border-indigo-600 bg-indigo-600 text-white'
                        : done
                          ? 'border-teal-200 bg-teal-50 text-teal-700 hover:bg-teal-100'
                          : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                    }`}
                  >
                    {done && !current ? '✓' : i + 1}
                  </button>
                )
              })}
            </nav>
          )}
        </div>

        <div className="flex min-w-0 flex-col gap-4">
          {isCodingRound ? (
            <CodingSubmission
              questionId={question.id}
              examples={question.codingProblem?.examples ?? []}
              hiddenTestCount={question.codingProblem?.hiddenTestCount ?? 0}
              savedCode={question.answer?.submittedCode ?? (isAnswered ? answered : null)}
              savedLanguage={question.answer?.codeLanguage}
              review={codingReview ?? parseCodeReview(activeRound?.evaluation?.details)}
              onSubmitted={(code, _language, review) => {
                setAnswers((current) => ({ ...current, [question.id]: code }))
                setCodingReview(review)
                void finishRound()
              }}
            />
          ) : isAssessmentRound ? (
            <section className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-sm font-semibold text-slate-900">Choose one answer</h2>
                {activeRound?.roundType === 'APTITUDE' && (
                  <span className="rounded-full bg-indigo-50 px-2.5 py-0.5 text-[11px] font-medium text-indigo-700">
                    1 mark per correct answer
                  </span>
                )}
              </div>
              <div className="mt-3 grid gap-2.5">
                {(question.choices ?? []).map((choice, optionIndex) => {
                  const selected = draft === String(optionIndex) || answered === String(optionIndex)
                  return (
                    <button
                      key={`${question.id}-${optionIndex}`}
                      type="button"
                      disabled={isAnswered || saving}
                      aria-pressed={selected}
                      onClick={() => setDraft(String(optionIndex))}
                      className={`rounded-xl border p-3.5 text-left text-xs leading-5 transition ${
                        selected
                          ? 'border-indigo-500 bg-indigo-50 font-medium text-indigo-950'
                          : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300 hover:bg-slate-50'
                      } disabled:cursor-not-allowed`}
                    >
                      <span className="mr-2 font-semibold text-slate-400">{String.fromCharCode(65 + optionIndex)}.</span>
                      {choice}
                    </button>
                  )
                })}
              </div>
              {!isAnswered && (
                <div className="mt-4 flex flex-wrap items-center gap-2">
                  {idx > 0 && (
                    <button className={secondaryBtn} onClick={() => goTo(idx - 1)} disabled={saving}>
                      Previous
                    </button>
                  )}
                  <button className={secondaryBtn} onClick={skip} disabled={saving}>
                    Skip
                  </button>
                  <button
                    className={`${primaryBtn} ml-auto`}
                    onClick={() => void submit()}
                    disabled={saving || draft === ''}
                  >
                    {saving ? 'Saving…' : isLast ? 'Submit & finish' : 'Submit answer'}
                  </button>
                </div>
              )}
            </section>
          ) : (
            <AnswerInput
              value={isAnswered ? (answered ?? '') : draft}
              onChange={setDraft}
              readOnly={isAnswered}
              listening={speech.listening}
              transcribing={speech.transcribing}
              interim={speech.interim}
              sttSupported={speech.sttSupported}
              sttError={speech.sttError}
              language={language}
              maxLength={MAX_ANSWER}
              onMicToggle={() => {
                if (speech.listening) {
                  stopListening()
                } else {
                  micStartDraftRef.current = draft
                  micQuestionIdRef.current = question.id
                  startListening()
                }
              }}
              onClear={() => setDraft('')}
              onShortcutSubmit={() => void submit()}
              onPrevious={() => goTo(Math.max(0, idx - 1))}
              canPrevious={idx > 0}
              onSkip={skip}
              onSubmit={() => void submit()}
              saving={saving}
              isLast={isLast}
              showActions={!reaction}
            />
          )}

          {actionError && (
            <div role="alert" className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-700">
              {actionError}
              {needsEvaluation && (
                <button className="ml-3 font-semibold underline" onClick={() => void runEvaluation()}>
                  Retry evaluation
                </button>
              )}
              {activeRound?.status === 'IN_PROGRESS' && allAnswered && (
                <button className="ml-3 font-semibold underline" onClick={() => void finishRound()}>
                  Retry round completion
                </button>
              )}
              <button className="ml-3 font-semibold underline" onClick={() => setReloadKey((key) => key + 1)}>
                Reload saved progress
              </button>
            </div>
          )}

          {allAnswered && needsEvaluation && !actionError && !reaction && (
            <div className="rounded-2xl border border-indigo-200 bg-indigo-50/75 p-5">
              <p className="text-xs font-medium text-slate-700">
                All questions are answered. Get your score and detailed feedback.
              </p>
              <button className={`${primaryBtn} mt-3`} onClick={() => void runEvaluation()}>
                Get my evaluation
              </button>
            </div>
          )}

          {!reaction && !isCodingRound && isAnswered && (
            <div className="flex justify-between gap-2">
              <button className={secondaryBtn} onClick={() => goTo(Math.max(0, idx - 1))} disabled={idx === 0}>
                Previous
              </button>
              <button
                className={primaryBtn}
                onClick={() => goTo(Math.min(roundQuestions.length - 1, idx + 1))}
                disabled={idx === roundQuestions.length - 1}
              >
                Next question
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
