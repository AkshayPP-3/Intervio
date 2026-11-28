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

export type Question = {
  id: string
  interviewId: string
  roundId?: string | null
  parentQuestionId?: string | null
  questionText: string
  questionType: string | null
  order: number
  choices?: string[] | null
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
