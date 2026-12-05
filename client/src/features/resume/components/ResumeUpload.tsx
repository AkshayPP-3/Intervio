import { useRef, useState } from 'react'
import { Button } from '../../../components/ui/Button'
import { validateResumeFile } from '../resume.service'

type ResumeUploadProps = {
  uploading: boolean
  onUpload: (file: File) => void
  error: string | null
}

export function ResumeUpload({ uploading, onUpload, error }: ResumeUploadProps) {
  const inputRef = useRef<HTMLInputElement>(null)
  const [dragging, setDragging] = useState(false)
  const [localError, setLocalError] = useState<string | null>(null)

  function take(file: File | undefined) {
    if (!file) return
    const problem = validateResumeFile(file)
    setLocalError(problem)
    if (!problem) onUpload(file)
  }

  const shown = localError ?? error

  return (
    <div>
      <div
        role="button"
        tabIndex={0}
        aria-label="Upload a resume"
        onClick={() => !uploading && inputRef.current?.click()}
        onKeyDown={(e) => {
          if ((e.key === 'Enter' || e.key === ' ') && !uploading) {
            e.preventDefault()
            inputRef.current?.click()
          }
        }}
        onDragOver={(e) => {
          e.preventDefault()
          setDragging(true)
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault()
          setDragging(false)
          if (!uploading) take(e.dataTransfer.files[0])
        }}
        className={`cursor-pointer rounded-2xl border-2 border-dashed p-8 text-center transition ${
          dragging ? 'border-indigo-400 bg-indigo-50/70' : 'border-slate-200 bg-slate-50/40 hover:border-indigo-300'
        } ${uploading ? 'cursor-wait opacity-70' : ''}`}
      >
        <p className="text-xs font-semibold text-slate-900">
          {uploading ? 'Uploading…' : 'Drag a file here or click to upload'}
        </p>
        <p className="mt-1 text-[11px] text-slate-500">PDF, DOC or DOCX, up to 5 MB</p>
        {!uploading && (
          <Button size="sm" variant="secondary" className="mt-3.5" tabIndex={-1}>
            Choose file
          </Button>
        )}
        <input
          ref={inputRef}
          type="file"
          hidden
          accept=".pdf,.doc,.docx"
          onChange={(e) => {
            take(e.target.files?.[0])
            e.target.value = ''
          }}
        />
      </div>
      {shown && (
        <p role="alert" className="mt-2.5 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2 text-xs text-red-700">
          {shown}
        </p>
      )}
    </div>
  )
}
