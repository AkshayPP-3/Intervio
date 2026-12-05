import { useCallback, useEffect, useState } from 'react'
import type { ReactNode } from 'react'
import { useNavigate } from 'react-router-dom'
import { Button } from '../../components/ui/Button'
import { Card } from '../../components/ui/Card'
import { useAuth } from '../../hooks/useAuth'
import { errorMessage } from '../../services/api'
import { average, formatShortDate, pct } from '../../utils/helpers'
import type { DashboardData } from '../../types/interview.types'
import { PerformanceChart } from './components/PerformanceChart'
import { RecentInterviews } from './components/RecentInterviews'
import { StatsCard } from './components/StatsCard'
import { countAnsweredQuestions, getDashboard } from './dashboard.service'

const PRACTICE_FOR: Record<string, string> = {
  Technical: 'Technical fundamentals',
  Communication: 'Communication',
  Confidence: 'an HR',
}

function useDashboard() {
  const [data, setData] = useState<DashboardData | null>(null)
  const [answered, setAnswered] = useState<number | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const [tick, setTick] = useState(0)

  useEffect(() => {
    let cancelled = false

    async function load() {
      setLoading(true)
      setError(null)
      try {
        const dashboard = await getDashboard()
        if (cancelled) return
        setData(dashboard)
        setLoading(false)

        if (typeof dashboard.stats.answeredQuestions === 'number') {
          setAnswered(dashboard.stats.answeredQuestions)
          return
        }

        setAnswered(null)
        if (dashboard.stats.completedInterviews === 0) {
          setAnswered(0)
          return
        }
        try {
          const count = await countAnsweredQuestions()
          if (!cancelled) setAnswered(count)
        } catch {
          /* leave as "—" */
        }
      } catch (e) {
        if (cancelled) return
        setError(errorMessage(e, 'Something went wrong'))
        setLoading(false)
      }
    }

    void load()
    return () => {
      cancelled = true
    }
  }, [tick])

  const reload = useCallback(() => setTick((t) => t + 1), [])
  return { data, answered, error, loading, reload }
}

function DashboardSkeleton() {
  return (
    <div className="animate-pulse space-y-4" aria-busy="true" aria-label="Loading dashboard">
      <div className="grid grid-cols-2 gap-4 xl:grid-cols-4">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="h-24 rounded-2xl border border-slate-200 bg-white" />
        ))}
      </div>
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <div className="h-64 rounded-2xl border border-slate-200 bg-white" />
        <div className="h-64 rounded-2xl border border-slate-200 bg-white" />
      </div>
      <div className="h-28 rounded-2xl bg-indigo-50/70" />
    </div>
  )
}

export function Dashboard() {
  const navigate = useNavigate()
  const { user } = useAuth()
  const { data, answered, error, loading, reload } = useDashboard()
  const userName = user?.name?.split(' ')[0] ?? 'there'

  const header = (
    <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
      <div className="min-w-0">
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">Welcome back, {userName}</h1>
        <p className="mt-1 text-xs text-slate-500">
          {data && data.stats.totalInterviews > 0
            ? 'Here is how your practice is going.'
            : 'Take your first mock interview or practice set to track your progress.'}
        </p>
      </div>
      <Button onClick={() => navigate('/interviews/new')}>New interview</Button>
    </div>
  )

  const page = 'mx-auto w-full max-w-6xl px-4 py-6 md:px-6'

  if (loading && !data) {
    return (
      <div className={page}>
        {header}
        <DashboardSkeleton />
      </div>
    )
  }

  if (error && !data) {
    return (
      <div className={page}>
        {header}
        <div role="alert" className="rounded-2xl border border-red-200 bg-red-50 p-5">
          <p className="text-sm font-semibold text-red-900">Could not load your dashboard</p>
          <p className="mt-1 text-xs text-red-700">{error}</p>
          <Button className="mt-4" onClick={reload}>
            Try again
          </Button>
        </div>
      </div>
    )
  }

  if (!data) return null

  const { stats, recentInterviews, recentEvaluations } = data

  const trend = recentEvaluations
    .filter((e) => e.overallScore != null)
    .slice()
    .sort((a, b) => +new Date(a.createdAt) - +new Date(b.createdAt))
    .map((e) => ({ day: formatShortDate(e.createdAt), score: Math.round(e.overallScore as number) }))

  const dims = [
    { key: 'Technical', value: average(recentEvaluations.map((e) => e.technicalScore)) },
    { key: 'Communication', value: average(recentEvaluations.map((e) => e.communicationScore)) },
    { key: 'Confidence', value: average(recentEvaluations.map((e) => e.confidenceScore)) },
  ]
  const scored = dims.filter((d): d is { key: string; value: number } => d.value != null)
  const weakest = scored.length ? scored.reduce((a, b) => (b.value < a.value ? b : a)) : null
  const unfinished = recentInterviews.find((i) => i.status === 'IN_PROGRESS')

  let suggestion: ReactNode
  if (stats.totalInterviews === 0) {
    suggestion = (
      <>
        <p className="mt-1 text-sm text-slate-700">
          Start a role-based mock interview or try a focused practice set to benchmark your skills.
        </p>
        <div className="mt-3.5 flex flex-wrap gap-2">
          <Button size="sm" variant="secondary" onClick={() => navigate('/interviews/new')}>
            Start an interview
          </Button>
          <Button size="sm" variant="secondary" onClick={() => navigate('/practice')}>
            Choose a practice topic
          </Button>
        </div>
      </>
    )
  } else if (unfinished) {
    suggestion = (
      <>
        <p className="mt-1 text-sm text-slate-700">
          You left “{unfinished.title}” in progress. Finish it to get your evaluation and score.
        </p>
        <div className="mt-3.5">
          <Button size="sm" variant="secondary" onClick={() => navigate(`/interviews/${unfinished.id}`)}>
            Continue interview
          </Button>
        </div>
      </>
    )
  } else if (weakest) {
    const target = PRACTICE_FOR[weakest.key]
    suggestion = (
      <>
        <p className="mt-1 text-sm text-slate-700">
          Your {weakest.key.toLowerCase()} score is lowest ({pct(weakest.value)}). Try {target ?? 'a focused'} practice set.
        </p>
        <div className="mt-3.5">
          <Button size="sm" variant="secondary" onClick={() => navigate('/practice')}>
            Choose a practice topic
          </Button>
        </div>
      </>
    )
  } else {
    suggestion = (
      <>
        <p className="mt-1 text-sm text-slate-700">
          Keep your momentum going with a new role-based interview or targeted topic drill.
        </p>
        <div className="mt-3.5">
          <Button size="sm" variant="secondary" onClick={() => navigate('/practice')}>
            Choose a practice topic
          </Button>
        </div>
      </>
    )
  }

  return (
    <div className={page}>
      {header}

      {error && (
        <p role="alert" className="mb-4 rounded-xl border border-red-200 bg-red-50 px-4 py-2.5 text-xs text-red-700">
          Refresh failed: {error}. Showing the last loaded data.
        </p>
      )}

      <div className="grid grid-cols-2 gap-4 xl:grid-cols-4">
        <StatsCard title="Total interviews" value={stats.totalInterviews} />
        <StatsCard title="Average score" value={pct(stats.averageScore)} tone="teal" />
        <StatsCard title="Questions answered" value={answered == null ? '—' : answered} />
        <StatsCard title="Best score" value={pct(stats.bestScore)} tone="indigo" />
      </div>

      <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Card title="Score trend">
          <PerformanceChart data={trend} />
          <p className="mt-2 text-[11px] text-slate-400">
            Latest {trend.length || 5} evaluated interviews
          </p>
        </Card>

        <Card title="Strengths and weaknesses">
          {scored.length === 0 ? (
            <div className="flex h-48 items-center justify-center rounded-xl border border-dashed border-slate-200 bg-slate-50/50 px-4 text-center">
              <p className="text-xs text-slate-500">Skill analysis appears after your first evaluated interview.</p>
            </div>
          ) : (
            <div className="space-y-4 pt-1">
              {dims.map((d) => (
                <div key={d.key}>
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium text-slate-700">{d.key}</span>
                    <span className="font-semibold text-slate-700">{pct(d.value)}</span>
                  </div>
                  <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-slate-100">
                    <div
                      className={`h-full rounded-full transition-all ${
                        d.key === weakest?.key ? 'bg-amber-500' : 'bg-teal-500'
                      }`}
                      style={{ width: `${Math.min(100, Math.max(0, d.value ?? 0))}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>

      <section className="mt-4 rounded-2xl border border-indigo-100 bg-indigo-50/75 p-5">
        <p className="text-xs font-semibold text-indigo-600">AI suggestion</p>
        {suggestion}
      </section>

      <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Card
          title="Interview history"
          action={
            <button
              type="button"
              onClick={() => navigate('/interviews')}
              className="text-xs font-semibold text-indigo-600 hover:text-indigo-700"
            >
              View all
            </button>
          }
        >
          <RecentInterviews
            interviews={recentInterviews.slice(0, 4)}
            evaluations={recentEvaluations}
            onOpen={(id) => navigate(`/interviews/${id}`)}
          />
        </Card>

        <Card title="Practice by topic" className="flex flex-col justify-between">
          <div>
            <p className="text-xs leading-5 text-slate-500">
              Pick a subject, a topic and the number of questions.
            </p>
          </div>
          <div className="mt-4">
            <Button size="sm" variant="secondary" onClick={() => navigate('/practice')}>
              Browse practice topics
            </Button>
          </div>
        </Card>
      </div>
    </div>
  )
}
