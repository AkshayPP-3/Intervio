import { useMemo } from 'react'

type Props = {
  value: string
  onChange: (value: string) => void
  readOnly: boolean
  listening: boolean
  transcribing?: boolean
  interim: string
  sttSupported: boolean
  sttError: string | null
  language: string
  maxLength: number
  onMicToggle: () => void
  onClear: () => void
  onShortcutSubmit: () => void
  onPrevious?: () => void
  canPrevious?: boolean
  onSkip?: () => void
  onSubmit?: () => void
  saving?: boolean
  isLast?: boolean
  showActions?: boolean
}

export function AnswerInput({
  value,
  onChange,
  readOnly,
  listening,
  transcribing = false,
  interim,
  sttSupported,
  sttError,
  language,
  maxLength,
  onMicToggle,
  onClear,
  onShortcutSubmit,
  onPrevious,
  canPrevious = false,
  onSkip,
  onSubmit,
  saving = false,
  isLast = false,
  showActions = true,
}: Props) {
  const words = useMemo(() => (value.trim() ? value.trim().split(/\s+/).length : 0), [value])

  const tipText =
    !readOnly && words > 0 && words < 12
      ? 'Short answers usually score lower. Try adding a real example or outcome.'
      : 'Tip: explain your reasoning clearly and include a concrete example.'

  return (
    <section className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <h3 className="text-sm font-semibold text-slate-900">{readOnly ? 'Your saved answer' : 'Your answer'}</h3>
          {!readOnly && (
            <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-medium text-slate-600">
              {language}
            </span>
          )}
        </div>
        {!readOnly && value && (
          <button
            type="button"
            onClick={onClear}
            className="text-xs font-medium text-slate-400 transition hover:text-slate-700"
          >
            Clear
          </button>
        )}
      </div>

      {!sttSupported && !readOnly && (
        <p className="mt-3 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800">
          Voice input is unavailable in this browser. Type your answer below.
        </p>
      )}
      {sttError && (
        <p role="alert" className="mt-3 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
          {sttError}
        </p>
      )}

      <textarea
        aria-label="Answer"
        value={value}
        readOnly={readOnly}
        maxLength={maxLength}
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
            e.preventDefault()
            onShortcutSubmit()
          }
        }}
        placeholder={
          readOnly
            ? ''
            : `Type or speak your answer here${language !== 'English' ? ` (English or ${language})` : ''}`
        }
        className="mt-3 h-44 w-full resize-y rounded-xl border border-slate-200 bg-slate-50/50 p-3.5 text-sm leading-6 text-slate-900 outline-none transition placeholder:text-slate-400 read-only:bg-slate-50 read-only:text-slate-700 focus:border-indigo-500 focus:bg-white"
      />

      {listening && (
        <p className="mt-2.5 flex items-center gap-2 text-xs font-medium text-red-600">
          <span className="size-2 animate-pulse rounded-full bg-red-500" />
          Listening ({language})… {interim && <span className="font-normal italic text-slate-600">{interim}</span>}
        </p>
      )}
      {!listening && transcribing && (
        <p className="mt-2.5 flex items-center gap-2 text-xs font-medium text-indigo-600">
          <span className="size-2 animate-pulse rounded-full bg-indigo-500" />
          Refining {language} speech transcript…
        </p>
      )}

      {!readOnly && (
        <div className="mt-3 rounded-xl border border-amber-200/70 bg-amber-50/90 px-3.5 py-2.5 text-xs text-amber-800">
          {tipText}
        </div>
      )}

      {showActions && !readOnly && (
        <div className="mt-4 flex flex-wrap items-center gap-2">
          {canPrevious && onPrevious && (
            <button
              type="button"
              onClick={onPrevious}
              disabled={saving}
              className="h-10 rounded-xl border border-slate-200 bg-white px-3.5 text-xs font-semibold text-slate-600 transition hover:bg-slate-50 disabled:opacity-50"
            >
              Previous
            </button>
          )}
          {onSkip && (
            <button
              type="button"
              onClick={onSkip}
              disabled={saving}
              className="h-10 rounded-xl border border-slate-200 bg-white px-4 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 disabled:opacity-50"
            >
              Skip
            </button>
          )}
          <button
            type="button"
            onClick={onMicToggle}
            disabled={!sttSupported}
            aria-pressed={listening}
            className={`h-10 rounded-xl border px-4 text-xs font-semibold transition disabled:cursor-not-allowed disabled:opacity-50 ${
              listening
                ? 'border-red-300 bg-red-50 text-red-700 hover:bg-red-100'
                : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
            }`}
          >
            {listening ? 'Stop mic' : 'Speak'}
          </button>
          {onSubmit && (
            <button
              type="button"
              onClick={onSubmit}
              disabled={saving || !value.trim()}
              className="ml-auto h-10 flex-1 rounded-xl bg-indigo-600 px-5 text-xs font-semibold text-white shadow-xs transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-50 sm:flex-initial"
            >
              {saving ? 'Reviewing…' : isLast ? 'Submit & finish' : 'Submit answer'}
            </button>
          )}
        </div>
      )}
    </section>
  )
}
