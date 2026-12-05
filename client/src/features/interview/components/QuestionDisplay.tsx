import type { Question } from '../interview.service'

type Props = {
  index: number
  total: number
  question: Question
  speaking: boolean
  ttsSupported: boolean
  voiceMissing: boolean
  language: string
  autoRead: boolean
  onAutoReadChange: (value: boolean) => void
  onListen: () => void
  onStop: () => void
}

export function QuestionDisplay({
  index,
  total,
  question,
  speaking,
  ttsSupported,
  voiceMissing,
  language,
  autoRead,
  onAutoReadChange,
  onListen,
  onStop,
}: Props) {
  return (
    <section
      className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-[0_1px_2px_rgba(15,23,42,0.03)]"
      aria-live="polite"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="text-xs font-semibold text-indigo-600">Interviewer</span>
          <span className="text-xs text-slate-300">·</span>
          <span className="text-xs text-slate-500">
            Question {index + 1} of {total}
          </span>
        </div>

        {ttsSupported && (
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={speaking ? onStop : onListen}
              className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-medium text-slate-700 transition hover:bg-slate-50"
            >
              {speaking ? 'Stop audio' : 'Read aloud'}
            </button>
            <button
              type="button"
              onClick={() => onAutoReadChange(!autoRead)}
              aria-pressed={autoRead}
              className={`rounded-lg px-2.5 py-1 text-[11px] font-medium transition ${
                autoRead
                  ? 'bg-indigo-50 text-indigo-700'
                  : 'bg-slate-100 text-slate-500 hover:text-slate-700'
              }`}
            >
              Auto-read {autoRead ? 'on' : 'off'}
            </button>
          </div>
        )}
      </div>

      <h2 className="mt-3 text-base font-semibold leading-7 text-slate-900">{question.questionText}</h2>

      {voiceMissing && (
        <p className="mt-3 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800">
          Your device has no {language} voice installed; question shown as text.
        </p>
      )}
    </section>
  )
}
