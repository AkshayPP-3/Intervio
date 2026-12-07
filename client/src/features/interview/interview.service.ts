
import { ApiError, api, getOrNull } from '../../services/api'
import { LANGUAGE_LOCALES } from '../../utils/constants'
import type { Answer, Evaluation, Interview, InterviewDetail, InterviewRound, Question } from '../../types/interview.types'

export type { Answer, CodingProblem, Evaluation, Interview, InterviewDetail, InterviewRound, InterviewRoundType, InterviewStatus, Question, QuestionReview } from '../../types/interview.types'

export const listInterviews = () => api.get<Interview[]>('/interviews')

export const getInterview = (id: string) => api.get<InterviewDetail>(`/interviews/${id}`)

export const updateInterviewRound = (
  interviewId: string,
  roundId: string,
  status: 'IN_PROGRESS' | 'COMPLETED',
) => api.patch<Pick<InterviewRound, 'id' | 'order' | 'durationSeconds' | 'status' | 'startedAt' | 'completedAt'>>(
  `/interviews/${interviewId}/rounds/${roundId}`,
  { status },
)

export type CodeReview = {
  overallScore: number
  correctness: number
  reasoning: number
  edgeCases: number
  codeQuality: number
  timeComplexity: string
  spaceComplexity: string
  feedback: string
  expectedAnswer?: string
  strengths: string[]
  improvements: string[]
}

export type CodeTestResult = {
  index: number
  passed: boolean
  verdict: string
  stdout: string
  diagnostic: string | null
}

export type CodingRunReport = {
  sampleResults: CodeTestResult[]
  customResults: CodeTestResult[]
  hidden: { passed: number; total: number }
  passed: number
  total: number
  compileError: string | null
  canSubmit: boolean
}

function isCodeReview(value: unknown): value is CodeReview {
  if (typeof value !== 'object' || value === null) return false
  const result = value as Record<string, unknown>
  const scoreKeys = ['overallScore', 'correctness', 'reasoning', 'edgeCases', 'codeQuality'] as const
  return !(
    scoreKeys.some((key) => {
      const score = result[key]
      return typeof score !== 'number' || score < 0 || score > 100
    }) ||
    typeof result.timeComplexity !== 'string' ||
    typeof result.spaceComplexity !== 'string' ||
    typeof result.feedback !== 'string' ||
    !Array.isArray(result.strengths) ||
    !result.strengths.every((item) => typeof item === 'string') ||
    !Array.isArray(result.improvements) ||
    !result.improvements.every((item) => typeof item === 'string')
  )
}

export function parseCodeReview(value: unknown): CodeReview | null {
  return isCodeReview(value) ? value : null
}

export async function runCodeSolution(input: {
  questionId: string
  language: string
  code: string
  customTestCases: { input: string; expectedOutput: string }[]
}): Promise<CodingRunReport> {
  return api.post('/answers/code/run', input)
}

export async function submitCodeSolution(input: {
  questionId: string
  language: string
  code: string
}): Promise<{ answer: Answer; evaluation: CodeReview; tests: CodingRunReport }> {
  return api.post('/answers/code', input)
}

export async function createInterview(input: {
  title: string
  role: string
  difficulty?: string | null
  language?: string | null
  experienceLevel?: string | null
  interviewStyle?: string | null
  roundTypes?: string[]
}): Promise<string> {
  const body: Record<string, unknown> = { title: input.title, role: input.role }
  if (input.difficulty) body.difficulty = input.difficulty
  if (input.language) body.language = input.language
  if (input.experienceLevel) body.experienceLevel = input.experienceLevel
  if (input.interviewStyle) body.interviewStyle = input.interviewStyle
  if (input.roundTypes?.length) body.roundTypes = input.roundTypes
  // The server asks Gemini for the questions, so this call can take a few seconds.
  const res = await api.post<{ interview: { id: string } }>('/interviews', body)
  return res.interview.id
}

export const cancelInterview = (id: string) => api.patch<unknown>(`/interviews/${id}/status`, { status: 'CANCELLED' })

export const deleteInterview = (id: string) => api.del(`/interviews/${id}`)

/** Returns null when the question has no answer yet (server answers 404). */
export const getAnswer = (questionId: string) => getOrNull<Answer>(`/answers/question/${questionId}`)

/**
 * The server only allows ONE answer per question (409 on a second POST), so if
 * the answer already exists we return the saved text instead of failing.
 */
export async function saveAnswer(
  questionId: string,
  answerText: string,
): Promise<{ answerText: string; reaction: string | null; followUpQuestion: Question | null }> {
  try {
    const a = await api.post<Answer & {
      reaction?: string | null
      followUpQuestion?: Question | null
    }>('/answers', { questionId, answerText })
    return {
      answerText: a.answerText ?? answerText,
      reaction: a.reaction ?? null,
      followUpQuestion: a.followUpQuestion ?? a.question?.followUpQuestion ?? null,
    }
  } catch (e) {
    if (e instanceof ApiError && e.status === 409) {
      const existing = await getAnswer(questionId)
      if (existing?.answerText) {
        return {
          answerText: existing.answerText,
          reaction: null,
          followUpQuestion: existing.question?.followUpQuestion ?? null,
        }
      }
    }
    throw e
  }
}

export async function transcribeSpeech(audioBlob: Blob, language?: string | null): Promise<string> {
  const form = new FormData()
  form.append('audio', audioBlob, 'answer.webm')
  if (language) form.append('language', language)
  const res = await api.upload<{ transcript: string }>('/interviews/speech/stt', form)
  return res.transcript ?? ''
}

export async function synthesizeSpeech(text: string): Promise<{ audioBase64: string; mimeType: string }> {
  return api.post<{ audioBase64: string; mimeType: string }>('/interviews/speech/tts', {
    text,
    languageCode: 'en-IN',
  })
}

export const getEvaluation = (interviewId: string) => getOrNull<Evaluation>(`/evaluations/interview/${interviewId}`)

/** Asks Gemini to score the interview. Every question must be answered first. */
export async function evaluateInterview(interviewId: string): Promise<Evaluation> {
  try {
    return await api.post<Evaluation>('/evaluations', { interviewId })
  } catch (e) {
    // Already evaluated (double click or a retry): just load it.
    if (e instanceof ApiError && e.status === 409) {
      const existing = await getEvaluation(interviewId)
      if (existing) return existing
    }
    throw e
  }
}

/* -------------------------------- helpers --------------------------------- */

export { LANGUAGE_LOCALES }
export { parseList } from '../../utils/helpers'

export const stripMarkdownForDisplay = (text: string): string =>
  text
    .replace(/^\s*#{1,6}\s*/gm, '')
    .replace(/\*\*(.*?)\*\*/g, '$1')
    .trim()

export function buildCodingSpokenText(question: Question): string {
  const cp = question.codingProblem
  if (!cp) return stripMarkdownForDisplay(question.questionText)
  return `${cp.title}. ${cp.statement.join(' ')}`
}

export function extractRoundMarks(round: InterviewRound): { points: number; maxPoints: number } | null {
  const details =
    typeof round.evaluation?.details === 'object' && round.evaluation.details !== null
      ? (round.evaluation.details as Record<string, unknown>)
      : null
  if (details && typeof details.points === 'number' && typeof details.maxPoints === 'number') {
    return { points: details.points, maxPoints: details.maxPoints }
  }
  if (details && typeof details.correct === 'number' && typeof details.total === 'number') {
    return { points: details.correct, maxPoints: details.total }
  }
  return null
}

export const localeFor = (language: string | null | undefined) =>
  (language && LANGUAGE_LOCALES[language]) || 'en-IN'

export const SKIP_TEXT = 'I would like to skip this question.'

const DRAFT_PREFIX = 'intervio_draft_'
export const loadDraft = (questionId: string | undefined): string => {
  if (!questionId) return ''
  try {
    return sessionStorage.getItem(DRAFT_PREFIX + questionId) ?? ''
  } catch {
    return ''
  }
}
export const saveDraft = (questionId: string, text: string) => {
  try {
    if (text) sessionStorage.setItem(DRAFT_PREFIX + questionId, text)
    else sessionStorage.removeItem(DRAFT_PREFIX + questionId)
  } catch {
    /* ignore */
  }
}
