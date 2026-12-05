import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { PageHeader } from '../../../components/common/PageHeader'
import { Button } from '../../../components/ui/Button'
import { Card } from '../../../components/ui/Card'
import { Modal } from '../../../components/ui/Modal'
import { errorMessage } from '../../../services/api'
import { STATUS_LABEL } from '../../../utils/constants'
import type { Interview, InterviewStatus } from '../../../types/interview.types'
import { InterviewCard } from '../components/InterviewCard'
import { InterviewSetup } from '../components/InterviewSetup'
import { deleteInterview, listInterviews } from '../interview.service'

type Filter = 'ALL' | InterviewStatus
const FILTERS: Filter[] = ['ALL', 'IN_PROGRESS', 'COMPLETED', 'CANCELLED']

export function InterviewList() {
  const navigate = useNavigate()
  const [items, setItems] = useState<Interview[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [filter, setFilter] = useState<Filter>('ALL')
  const [toDelete, setToDelete] = useState<Interview | null>(null)
  const [deleting, setDeleting] = useState(false)

  const [tick, setTick] = useState(0)
  const load = () => {
    setError(null)
    setTick((t) => t + 1)
  }

  useEffect(() => {
    let cancelled = false
    listInterviews()
      .then((list) => {
        if (!cancelled) setItems(list)
      })
      .catch((e) => {
        if (!cancelled) setError(errorMessage(e, 'Could not load your interviews.'))
      })
    return () => {
      cancelled = true
    }
  }, [tick])

  async function confirmDelete() {
    if (!toDelete) return
    setDeleting(true)
    try {
      await deleteInterview(toDelete.id)
      setItems((list) => (list ?? []).filter((i) => i.id !== toDelete.id))
      setToDelete(null)
    } catch (e) {
      setError(errorMessage(e, 'Could not delete the interview.'))
      setToDelete(null)
    } finally {
      setDeleting(false)
    }
  }

  const shown = (items ?? []).filter((i) => filter === 'ALL' || i.status === filter)

  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-6 md:px-6">
      <PageHeader title="Interviews" description="Configure a new mock interview or continue a saved session." />

      <InterviewSetup />

      <Card
        title="Your interviews"
        className="mt-6"
        action={
          <div className="flex flex-wrap gap-1.5" role="group" aria-label="Filter interviews">
            {FILTERS.map((f) => (
              <button
                key={f}
                onClick={() => setFilter(f)}
                aria-pressed={filter === f}
                className={`rounded-lg px-2.5 py-1 text-[11px] font-medium transition ${
                  filter === f
                    ? 'bg-indigo-600 text-white'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200 hover:text-slate-900'
                }`}
              >
                {f === 'ALL' ? 'All' : STATUS_LABEL[f]}
              </button>
            ))}
          </div>
        }
      >
        {error && (
          <p role="alert" className="mb-3 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2 text-xs text-red-700">
            {error}{' '}
            <button className="font-semibold underline" onClick={load}>
              Try again
            </button>
          </p>
        )}
        {items === null && !error && <p className="text-xs text-slate-500">Loading your interviews…</p>}
        {items && shown.length === 0 && (
          <p className="text-xs text-slate-500">
            {items.length === 0 ? 'No interviews yet. Start one above.' : 'No interviews match this filter.'}
          </p>
        )}
        <div className="space-y-2.5">
          {shown.map((i) => (
            <InterviewCard
              key={i.id}
              interview={i}
              onOpen={() => navigate(`/interviews/${i.id}`)}
              onReport={() => navigate(`/reports/${i.id}`)}
              onDelete={() => setToDelete(i)}
            />
          ))}
        </div>
      </Card>

      <Modal open={toDelete !== null} title="Delete interview?" busy={deleting} onClose={() => setToDelete(null)}>
        <p className="text-xs leading-5 text-slate-600">
          “{toDelete?.title}” and its questions, answers and report will be permanently deleted.
        </p>
        <div className="mt-4 flex justify-end gap-2">
          <Button variant="secondary" onClick={() => setToDelete(null)} disabled={deleting}>
            Cancel
          </Button>
          <Button variant="danger" onClick={() => void confirmDelete()} loading={deleting}>
            Delete
          </Button>
        </div>
      </Modal>
    </div>
  )
}
