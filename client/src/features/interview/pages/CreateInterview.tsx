import { useSearchParams } from 'react-router-dom'
import { PageHeader } from '../../../components/common/PageHeader'
import { InterviewSetup } from '../components/InterviewSetup'

/** /interviews/new, optionally /interviews/new?role=Backend%20Developer */
export function CreateInterview() {
  const [params] = useSearchParams()
  const role = params.get('role') ?? undefined
  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-6 md:px-6">
      <PageHeader title="New interview" description="Pick a stream, difficulty and language. Intervio writes the questions." />
      <InterviewSetup {...(role ? { initialRole: role } : {})} />
    </div>
  )
}
