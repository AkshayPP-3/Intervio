import { useState } from 'react'
import { Button } from '../../../components/ui/Button'
import type { Resume } from '../../../types/resume.types'
import { formatDate } from '../../../utils/helpers'

type ResumeCardProps = {
  resume: Resume
  busy: boolean
  onRename: (name: string) => Promise<void>
  onDelete: () => void
}

export function ResumeCard({ resume, busy, onRename, onDelete }: ResumeCardProps) {
  const [editing, setEditing] = useState(false)
  const [name, setName] = useState(resume.fileName)
  const [saving, setSaving] = useState(false)

  async function save() {
    const next = name.trim()
    if (!next || next === resume.fileName) {
      setEditing(false)
      setName(resume.fileName)
      return
    }
    setSaving(true)
    try {
      await onRename(next)
      setEditing(false)
    } finally {
      setSaving(false)
    }
  }

  return (
    <article className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200/80 bg-slate-50/60 px-4 py-3">
      <div className="min-w-0 flex-1">
        {editing ? (
          <input
            autoFocus
            aria-label="Resume file name"
            value={name}
            maxLength={150}
            onChange={(e) => setName(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') void save()
              if (e.key === 'Escape') {
                setEditing(false)
                setName(resume.fileName)
              }
            }}
            className="h-9 w-full rounded-xl border border-slate-300 bg-white px-3 text-xs text-slate-900 outline-none focus:border-indigo-500"
          />
        ) : (
          <h3 className="truncate text-xs font-semibold text-slate-900">{resume.fileName}</h3>
        )}
        <p className="mt-0.5 text-[11px] text-slate-500">Uploaded {formatDate(resume.createdAt)}</p>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        {editing ? (
          <>
            <Button size="sm" loading={saving} onClick={() => void save()}>
              Save
            </Button>
            <Button
              size="sm"
              variant="ghost"
              disabled={saving}
              onClick={() => {
                setEditing(false)
                setName(resume.fileName)
              }}
            >
              Cancel
            </Button>
          </>
        ) : (
          <>
            {resume.fileUrl && (
              <a
                href={resume.fileUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex h-9 items-center rounded-xl border border-slate-200 bg-white px-3.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                View
              </a>
            )}
            <Button size="sm" variant="secondary" disabled={busy} onClick={() => setEditing(true)}>
              Rename
            </Button>
            <Button size="sm" variant="ghost" disabled={busy} onClick={onDelete}>
              Delete
            </Button>
          </>
        )}
      </div>
    </article>
  )
}
