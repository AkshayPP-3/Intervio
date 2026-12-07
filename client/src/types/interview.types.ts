export type InterviewStatus = 'IN_PROGRESS' | 'COMPLETED' | 'CANCELLED'

export type InterviewRoundType =
  | 'APTITUDE'
  | 'TECHNICAL_MCQ'
  | 'CODING'
  | 'CORE_TECHNICAL'
  | 'PROJECTS_RESUME'
  | 'SYSTEM_DESIGN'
  | 'SQL_DATABASE'
  | 'DEBUGGING_CODE_REVIEW'
  | 'HR_BEHAVIORAL'
  | 'COMMUNICATION_MANAGERIAL'
  | 'SPECIALIZED'

export type InterviewRoundStatus = 'PENDING' | 'IN_PROGRESS' | 'COMPLETED' | 'SKIPPED'

export type InterviewRound = {
  id: string
  interviewId: string
  roundType: InterviewRoundType
  title: string
  order: number
  durationSeconds: number | null
  status: InterviewRoundStatus
  startedAt: string | null
  completedAt: string | null
  evaluation: {
    id: string
    overallScore: number | null
    details: unknown
    feedback: string | null
    strengths: string | null
    weaknesses: string | null
  } | null
}

/** What the list endpoints return (no questions). */
export type Interview = {
  id: string
  title: string
  role: string
  difficulty: string | null
  language: string | null
  experienceLevel: string | null
  interviewStyle: string | null
  status: InterviewStatus
  createdAt: string
  updatedAt: string
}

export type CodingProblemCompany = {
  name: string
  frequency?: number
}

export type CodingProblemExample = {
  input: string
  output: string
  explanation?: string
}

export type CodingProblem = {
  kind: 'CODING_PROBLEM'
  title: string
  difficulty: 'Easy' | 'Medium' | 'Hard'
  platform: string
  topics: string[]
  companies: CodingProblemCompany[]
  statement: string[]
  inputFormat: string
  outputFormat: string
  examples: CodingProblemExample[]
  hiddenTestCount?: number
  constraints: string[]
  hint?: string
  followUp?: string
}

export type QuestionReview = {
  expectedAnswer: string
  mistakeFeedback: string
  isCorrect?: boolean
  marksAwarded?: number
  maxMarks?: number
}

export type Question = {
  id: string
  interviewId: string
  roundId?: string | null
  parentQuestionId?: string | null
  questionText: string
  questionType: string | null
  order: number
  choices?: string[] | null
  codingProblem?: CodingProblem | null
  correctOptionIndex?: number | null
  answer?: Answer | null
}

export type Answer = {
  id: string
  questionId: string
  answerText: string | null
  audioUrl: string | null
  codeLanguage?: string | null
  submittedCode?: string | null
  submittedAt?: string | null
  question?: {
    followUpQuestion?: Question | null
  }
}

export type Evaluation = {
  id: string
  interviewId: string
  overallScore: number | null
  technicalScore: number | null
  communicationScore: number | null
  confidenceScore: number | null
  feedback: string | null
  strengths: string | null
  weaknesses: string | null
  createdAt: string
}

export type InterviewDetail = Omit<Interview, 'updatedAt'> & {
  updatedAt?: string
  questions: Question[]
  rounds: InterviewRound[]
  evaluation: Evaluation | null
  questionReviews?: Record<string, QuestionReview>
}

export type DashboardData = {
  stats: {
    totalInterviews: number
    completedInterviews: number
    inProgressInterviews: number
    answeredQuestions?: number
    averageScore: number | null
    bestScore: number | null
  }
  recentInterviews: Interview[]
  recentEvaluations: Evaluation[]
}
