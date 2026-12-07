import { useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { PageHeader } from '../../components/common/PageHeader'
import { Button } from '../../components/ui/Button'
import { Card } from '../../components/ui/Card'
import { Loader } from '../../components/ui/Loader'
import { errorMessage } from '../../services/api'
import { formatDateTime, formatShortDate, pct } from '../../utils/helpers'
import { PerformanceChart } from '../dashboard/components/PerformanceChart'
import { createInterview, extractRoundMarks } from '../interview/interview.service'
import { QuestionReviewList } from '../interview/components/QuestionReviewList'
import { FeedbackSection } from './components/FeedbackSection'
import { ScoreCard } from './components/ScoreCard'
import { getReportDetail, listReports, weakestTip } from './evaluation.service'
import type { Report, ReportDetail } from './evaluation.service'

/** Reports page: every finished interview with its score, feedback and answers. */
export function Evaluation() {
  const navigate = useNavigate()
  const { interviewId } = useParams<{ interviewId: string }>()

  const [reports, setReports] = useState<Report[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [detailState, setDetailState] = useState<{ id: string; data?: ReportDetail; error?: string } | null>(null)
  const [actionError, setActionError] = useState<string | null>(null)
  const [retaking, setRetaking] = useState(false)
  const [tick, setTick] = useState(0)

  const load = () => {
    setError(null)
    setTick((t) => t + 1)
  }

  useEffect(() => {
    let cancelled = false
    listReports()
      .then((list) => {
        if (!cancelled) setReports(list)
      })
      .catch((e) => {
        if (!cancelled) setError(errorMessage(e, 'Could not load your reports.'))
      })
    return () => {
      cancelled = true
    }
  }, [tick])

  const selected = reports?.find((r) => r.interview.id === interviewId) ?? reports?.[0] ?? null
  const selectedId = selected?.interview.id

  useEffect(() => {
    if (!selectedId) return
    let cancelled = false
    getReportDetail(selectedId)
      .then((data) => {
        if (!cancelled) setDetailState({ id: selectedId, data })
      })
      .catch((e) => {
        if (!cancelled) setDetailState({ id: selectedId, error: errorMessage(e, 'Could not load this report.') })
      })
    return () => {
      cancelled = true
    }
  }, [selectedId])

  const current = detailState?.id === selectedId ? detailState : null
  const detail = current?.data ?? null
  const detailError = actionError ?? current?.error ?? null

  async function retake() {
    if (!selected) return
    setRetaking(true)
    setActionError(null)
    try {
      const id = await createInterview({
        title: selected.interview.title,
        role: selected.interview.role,
        difficulty: selected.interview.difficulty,
        language: selected.interview.language,
      })
      navigate(`/interviews/${id}`)
    } catch (e) {
      setActionError(errorMessage(e, 'Could not start a new interview.'))
      setRetaking(false)
    }
  }

  const page = 'mx-auto w-full max-w-6xl px-4 py-6 md:px-6'

  if (error) {
    return (
      <div className={page}>
        <PageHeader title="Reports" />
        <div role="alert" className="rounded-2xl border border-red-200 bg-red-50 p-5">
          <p className="text-xs text-red-700">{error}</p>
          <Button className="mt-3" onClick={load}>
            Try again
          </Button>
        </div>
      </div>
    )
  }
  if (reports === null) {
    return (
      <div className={page}>
        <PageHeader title="Reports" />
        <Loader label="Loading your reports…" />
      </div>
    )
  }
  if (reports.length === 0) {
    return (
      <div className={page}>
        <PageHeader title="Reports" description="Detailed feedback for every finished interview." />
        <Card>
          <p className="text-xs text-slate-600">No reports yet. Finish an interview and its report appears here.</p>
          <Button className="mt-3" onClick={() => navigate('/interviews')}>
            Start an interview
          </Button>
        </Card>
      </div>
    )
  }

  const trend = reports
    .slice()
    .reverse()
    .filter((r) => r.evaluation.overallScore != null)
    .map((r) => ({ day: formatShortDate(r.interview.createdAt), score: Math.round(r.evaluation.overallScore as number) }))

  return (
    <div className={page}>
      <PageHeader
        title="Reports"
        description="Detailed feedback for every finished interview."
        actions={
          selected && (
            <>
              <Button size="sm" variant="secondary" onClick={() => window.print()}>
                Download / print
              </Button>
              <Button size="sm" loading={retaking} onClick={() => void retake()}>
                Retake interview
              </Button>
            </>
          )
        }
      />

      <Card title="Score history" className="mb-4">
        <PerformanceChart data={trend} />
      </Card>

      <div className="grid items-start gap-4 lg:grid-cols-[270px_minmax(0,1fr)]">
        <Card className="max-h-[70vh] space-y-2 overflow-y-auto print:hidden">
          {reports.map((r) => {
            const active = r.interview.id === selectedId
            return (
              <button
                key={r.interview.id}
                onClick={() => navigate(`/reports/${r.interview.id}`)}
                aria-current={active ? 'true' : undefined}
                className={`block w-full rounded-xl border p-3 text-left transition ${
                  active
                    ? 'border-indigo-500 bg-indigo-50/70'
                    : 'border-slate-200/80 bg-white hover:border-slate-300 hover:bg-slate-50'
                }`}
              >
                <span className="flex items-center justify-between gap-2">
                  <span className="truncate text-xs font-semibold text-slate-900">{r.interview.title}</span>
                  <span className="shrink-0 rounded-full bg-indigo-50 px-2 py-0.5 text-[11px] font-semibold text-indigo-700">
                    {pct(r.evaluation.overallScore)}
                  </span>
                </span>
                <span className="mt-1 block truncate text-[11px] text-slate-500">
                  {r.interview.role} · {formatDateTime(r.interview.createdAt)}
                </span>
              </button>
            )
          })}
        </Card>

        <div className="min-w-0 space-y-4">
          {selected && (
            <div>
              <h2 className="text-base font-bold text-slate-900">{selected.interview.title}</h2>
              <p className="mt-0.5 text-xs text-slate-500">
                {[selected.interview.role, selected.interview.difficulty, selected.interview.language]
                  .filter(Boolean)
                  .join(' · ')}{' '}
                · {formatDateTime(selected.interview.createdAt)}
              </p>
            </div>
          )}
          {detailError && (
            <p role="alert" className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-700">
              {detailError}
            </p>
          )}
          {selected && (
            <>
              <ScoreCard
                overall={selected.evaluation.overallScore}
                technical={selected.evaluation.technicalScore}
                communication={selected.evaluation.communicationScore}
                confidence={selected.evaluation.confidenceScore}
              />
              <FeedbackSection
                feedback={selected.evaluation.feedback}
                strengths={selected.evaluation.strengths}
                weaknesses={selected.evaluation.weaknesses}
                tip={weakestTip(selected.evaluation)}
              />
            </>
          )}

          {detail?.interview.rounds && detail.interview.rounds.length > 0 && (
            <Card title="Round-wise scores">
              <ol className="space-y-2">
                {detail.interview.rounds.map((round) => {
                  const marks = extractRoundMarks(round)
                  return (
                    <li
                      key={round.id}
                      className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200/80 bg-slate-50/70 px-3.5 py-2.5"
                    >
                      <span className="text-xs font-semibold text-slate-900">
                        {round.order}. {round.title}
                      </span>
                      <span className="flex items-center gap-2">
                        {marks && (
                          <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-teal-700">
                            {marks.points} / {marks.maxPoints} marks
                          </span>
                        )}
                        {round.evaluation?.overallScore != null && (
                          <span className="rounded-full bg-indigo-50 px-2.5 py-0.5 text-[11px] font-semibold text-indigo-700">
                            {Math.round(round.evaluation.overallScore)}/100
                          </span>
                        )}
                      </span>
                    </li>
                  )
                })}
              </ol>
            </Card>
          )}

          <Card title="Question review & expected answers">
            {!detail && !detailError && <Loader label="Loading questions and answers…" />}
            {detail && (
              <QuestionReviewList
                questions={detail.questions}
                answers={detail.answers}
                questionReviews={detail.interview.questionReviews}
              />
            )}
          </Card>
        </div>
      </div>
    </div>
  )
}
