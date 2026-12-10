import { useMemo, useState } from 'react'
import type { FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import { errorMessage } from '../../../services/api'
import { LANGUAGES } from '../../../utils/constants'
import { createInterview } from '../interview.service'

const streams = [
  { name: 'Frontend', detail: 'React, TypeScript, web fundamentals', role: 'Frontend Developer' },
  { name: 'Backend', detail: 'APIs, databases, system design', role: 'Backend Developer' },
  { name: 'Full mock', detail: 'Mixed rounds: resume, DSA and architecture', role: 'Full Stack Developer' },
  { name: 'Aptitude', detail: 'Quantitative and logical reasoning', role: 'Aptitude' },
  { name: 'Communication', detail: 'Clarity, storytelling, tone', role: 'Communication' },
  { name: 'Technical', detail: 'Core concepts for your role', role: 'Software Engineer' },
  { name: 'HR and Behavioural', detail: 'Situational and culture fit', role: 'Behavioural and HR' },
  { name: 'System Design', detail: 'Trade-offs, scalability and architecture', role: 'System Design' },
  { name: 'Group Discussion', detail: 'Opinions and persuasion', role: 'Group Discussion' },
]

const templates = [
  { name: 'Campus placement', detail: 'Full mock · Beginner', role: 'Software Engineer', stream: 'Full mock', difficulty: 'Beginner' },
  { name: 'Product company', detail: 'Technical · Advanced', role: 'Product Engineer', stream: 'Technical', difficulty: 'Advanced' },
  { name: 'Service company', detail: 'Full mock · Intermediate', role: 'Software Developer', stream: 'Full mock', difficulty: 'Intermediate' },
  { name: 'Startup specialist', detail: 'HR and Behavioural · Intermediate', role: 'Startup Specialist', stream: 'HR and Behavioural', difficulty: 'Intermediate' },
]

const roundOptions = [
  { type: 'APTITUDE', name: 'Aptitude and Assessment', detail: 'General quantitative, logical and scenario reasoning (non-coding)' },
  { type: 'TECHNICAL_MCQ', name: 'Technical MCQ', detail: 'Core CS, programming and web fundamentals' },
  { type: 'CODING', name: 'Coding Round', detail: 'DSA problem solving with sandboxed test runner' },
  { type: 'CORE_TECHNICAL', name: 'Technical Interview', detail: 'OOP, DBMS, OS, networks and DSA' },
  { type: 'PROJECTS_RESUME', name: 'Projects and Resume', detail: 'Architecture, decisions and contributions' },
  { type: 'SYSTEM_DESIGN', name: 'System Design', detail: 'Requirements, architecture and trade-offs' },
  { type: 'SQL_DATABASE', name: 'SQL and Database', detail: 'Queries, joins, schema and transactions' },
  { type: 'DEBUGGING_CODE_REVIEW', name: 'Debugging and Code Review', detail: 'Edge cases, bugs and code quality' },
  { type: 'HR_BEHAVIORAL', name: 'HR and Behavioral', detail: 'Communication, goals and situations' },
  { type: 'COMMUNICATION_MANAGERIAL', name: 'Communication and Managerial', detail: 'Collaboration and workplace decisions' },
  { type: 'SPECIALIZED', name: 'Specialized Round', detail: 'Role-specific technologies and domains' },
] as const

const defaultFresherRounds = [
  'APTITUDE',
  'TECHNICAL_MCQ',
  'CODING',
  'CORE_TECHNICAL',
  'PROJECTS_RESUME',
  'HR_BEHAVIORAL',
] as const

const recommendedRounds: Record<string, string[]> = {
  Frontend: ['TECHNICAL_MCQ', 'CODING', 'DEBUGGING_CODE_REVIEW', 'CORE_TECHNICAL', 'PROJECTS_RESUME', 'HR_BEHAVIORAL'],
  Backend: ['CODING', 'SQL_DATABASE', 'SYSTEM_DESIGN', 'CORE_TECHNICAL', 'PROJECTS_RESUME', 'HR_BEHAVIORAL'],
  'Full mock': [...defaultFresherRounds],
  Aptitude: ['APTITUDE', 'COMMUNICATION_MANAGERIAL', 'HR_BEHAVIORAL'],
  Communication: ['COMMUNICATION_MANAGERIAL', 'HR_BEHAVIORAL', 'PROJECTS_RESUME'],
  Technical: ['TECHNICAL_MCQ', 'CODING', 'CORE_TECHNICAL', 'SQL_DATABASE', 'DEBUGGING_CODE_REVIEW'],
  'HR and Behavioural': ['HR_BEHAVIORAL', 'COMMUNICATION_MANAGERIAL', 'PROJECTS_RESUME'],
  'System Design': ['SYSTEM_DESIGN', 'SQL_DATABASE', 'CORE_TECHNICAL'],
  'Group Discussion': ['COMMUNICATION_MANAGERIAL', 'HR_BEHAVIORAL'],
}

type InterviewSetupProps = {
  /** Pre-select a role, e.g. from a link like /interviews/new?role=Backend%20Developer */
  initialRole?: string
}

/** The "configure an interview" form. Used on the Interviews and New interview pages. */
export function InterviewSetup({ initialRole }: InterviewSetupProps) {
  const navigate = useNavigate()
  const startRole = initialRole?.trim() || 'Software Engineer'
  const matchedStream = streams.find((stream) => stream.role === startRole)?.name ?? 'Technical'
  const [title, setTitle] = useState('')
  const [role, setRole] = useState(startRole)
  const [difficulty, setDifficulty] = useState('Beginner')
  const [language, setLanguage] = useState('English')
  const [experienceLevel, setExperienceLevel] = useState('Fresher')
  const [interviewStyle, setInterviewStyle] = useState('Generic')
  const [roundTypes, setRoundTypes] = useState<string[]>(() => [
    ...(recommendedRounds[matchedStream] ?? defaultFresherRounds),
  ])
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [activeStream, setActiveStream] = useState(matchedStream)

  function selectStream(stream: (typeof streams)[number]) {
    setActiveStream(stream.name)
    setRole(stream.role)
    setRoundTypes([...(recommendedRounds[stream.name] ?? defaultFresherRounds)])
  }

  function moveRound(type: string, toIndex: number) {
    setRoundTypes((current) => {
      const from = current.indexOf(type)
      if (from < 0 || toIndex < 0 || toIndex >= current.length || from === toIndex) return current
      const next = [...current]
      const [moved] = next.splice(from, 1)
      if (moved === undefined) return current
      next.splice(toIndex, 0, moved)
      return next
    })
  }

  function selectTemplate(template: (typeof templates)[number]) {
    const stream = streams.find((item) => item.name === template.stream)
    if (stream) selectStream(stream)
    setRole(template.role)
    setDifficulty(template.difficulty)
    setExperienceLevel(template.difficulty === 'Advanced' ? 'Experienced' : template.difficulty)
  }

  // Show selected rounds first in their priority order, followed by unselected rounds.
  const orderedRoundOptions = useMemo(() => {
    const priorityMap = new Map(roundTypes.map((type, index) => [type, index]))
    return [...roundOptions].sort((a, b) => {
      const aRank = priorityMap.get(a.type)
      const bRank = priorityMap.get(b.type)
      if (aRank !== undefined && bRank !== undefined) return aRank - bRank
      if (aRank !== undefined) return -1
      if (bRank !== undefined) return 1
      return 0
    })
  }, [roundTypes])

  const defaultForActive = activeStream ? recommendedRounds[activeStream] : undefined
  const isCustomOrder =
    defaultForActive !== undefined &&
    (defaultForActive.length !== roundTypes.length ||
      defaultForActive.some((item, index) => roundTypes[index] !== item))

  async function start(e: FormEvent) {
    e.preventDefault()
    if (!role.trim()) {
      setError('Please enter a role or stream.')
      return
    }
    if (roundTypes.length === 0) {
      setError('Select at least one interview round.')
      return
    }

    setBusy(true)
    setError(null)
    try {
      const id = await createInterview({
        title: title.trim() || `${role.trim()} mock interview`,
        role: role.trim(),
        difficulty,
        language,
        experienceLevel,
        interviewStyle,
        roundTypes,
      })
      navigate(`/interviews/${id}`)
    } catch (err) {
      setError(errorMessage(err, 'Could not create the interview.'))
      setBusy(false)
    }
  }

  const field =
    'mt-1.5 h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-xs text-slate-900 outline-none transition focus:border-indigo-500'

  return (
    <form onSubmit={(e) => void start(e)} className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_250px]">
      <div className="min-w-0 space-y-5 rounded-2xl border border-slate-200/90 bg-white p-5 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
        <div>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-sm font-semibold text-slate-900">Choose a stream</h2>
            <span className="text-[11px] text-slate-500">Sets round priority &amp; role focus</span>
          </div>
          <div className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-2 xl:grid-cols-3">
            {streams.map((stream) => {
              const active = activeStream === stream.name
              return (
                <button
                  key={stream.name}
                  type="button"
                  onClick={() => selectStream(stream)}
                  className={`rounded-xl border p-3.5 text-left transition ${
                    active
                      ? 'border-indigo-500 bg-indigo-50/70'
                      : 'border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50/70'
                  }`}
                >
                  <span className={`block text-xs font-semibold ${active ? 'text-indigo-700' : 'text-slate-900'}`}>
                    {stream.name}
                  </span>
                  <span className="mt-1 block text-[11px] leading-4 text-slate-500">{stream.detail}</span>
                </button>
              )
            })}
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 border-t border-slate-100 pt-5 sm:grid-cols-2">
          <label className="text-xs font-semibold text-slate-700">
            Difficulty
            <span className="mt-1.5 flex h-10 items-center rounded-xl border border-slate-200 bg-slate-50 p-1">
              {['Beginner', 'Intermediate', 'Advanced'].map((level) => (
                <button
                  key={level}
                  type="button"
                  onClick={() => setDifficulty(level)}
                  className={`h-8 flex-1 rounded-lg text-xs font-medium transition ${
                    difficulty === level
                      ? 'bg-indigo-600 text-white shadow-2xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {level}
                </button>
              ))}
            </span>
          </label>

          <label className="text-xs font-semibold text-slate-700">
            Your speaking language
            <select className={field} value={language} onChange={(e) => setLanguage(e.target.value)}>
              {LANGUAGES.map((l) => (
                <option key={l}>{l}</option>
              ))}
            </select>
          </label>

          <label className="text-xs font-semibold text-slate-700">
            Experience level
            <select className={field} value={experienceLevel} onChange={(e) => setExperienceLevel(e.target.value)}>
              {['Fresher', 'Beginner', 'Intermediate', 'Experienced'].map((level) => (
                <option key={level}>{level}</option>
              ))}
            </select>
          </label>

          <label className="text-xs font-semibold text-slate-700">
            Interview style
            <select className={field} value={interviewStyle} onChange={(e) => setInterviewStyle(e.target.value)}>
              {['Generic', 'Product-based', 'Service-based', 'Startup-style'].map((style) => (
                <option key={style}>{style}</option>
              ))}
            </select>
          </label>

          <fieldset className="border-t border-slate-100 pt-4 sm:col-span-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <legend className="text-xs font-semibold text-slate-700">
                  Interview round priority · {roundTypes.length} selected
                </legend>
                <p className="mt-0.5 text-[11px] text-slate-500">
                  {activeStream
                    ? `Prioritized for ${activeStream}. Add, remove, or change round order below.`
                    : 'Add, remove, or reorder the rounds below.'}
                </p>
              </div>
              {isCustomOrder && defaultForActive && (
                <button
                  type="button"
                  onClick={() => setRoundTypes([...defaultForActive])}
                  className="text-[11px] font-semibold text-indigo-600 hover:text-indigo-700"
                >
                  Reset to {activeStream} order
                </button>
              )}
            </div>

            {roundTypes.length > 0 && (
              <ol aria-label="Selected round order" className="mt-3 flex flex-wrap gap-2">
                {roundTypes.map((type, index) => {
                  const round = roundOptions.find((option) => option.type === type)
                  if (!round) return null
                  return (
                    <li
                      key={type}
                      className="flex items-center gap-1.5 rounded-lg border border-indigo-200 bg-indigo-50 px-2.5 py-1"
                    >
                      <select
                        aria-label={`Change priority of ${round.name}`}
                        value={index}
                        onChange={(event) => moveRound(type, Number(event.target.value))}
                        className="h-6 w-9 rounded-md border border-indigo-200 bg-white px-1 text-[10px] font-semibold text-indigo-700 outline-none focus:border-indigo-500"
                      >
                        {roundTypes.map((_, position) => (
                          <option key={position} value={position}>
                            #{position + 1}
                          </option>
                        ))}
                      </select>
                      <span className="text-[11px] font-medium text-indigo-800">{round.name}</span>
                    </li>
                  )
                })}
              </ol>
            )}

            <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
              {orderedRoundOptions.map((round) => {
                const priorityIdx = roundTypes.indexOf(round.type)
                const selected = priorityIdx !== -1
                return (
                  <button
                    key={round.type}
                    type="button"
                    aria-pressed={selected}
                    onClick={() =>
                      setRoundTypes((current) =>
                        selected ? current.filter((type) => type !== round.type) : [...current, round.type],
                      )
                    }
                    className={`rounded-xl border p-3 text-left transition ${
                      selected
                        ? 'border-indigo-500 bg-indigo-50/70'
                        : 'border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className={`block text-xs font-semibold ${selected ? 'text-indigo-700' : 'text-slate-900'}`}>
                        {selected ? '✓ ' : ''}
                        {round.name}
                      </span>
                      {selected && (
                        <span className="shrink-0 rounded-full bg-white px-2 py-0.5 text-[10px] font-semibold text-indigo-700">
                          Priority {priorityIdx + 1}
                        </span>
                      )}
                    </div>
                    <span className="mt-0.5 block text-[11px] leading-4 text-slate-500">{round.detail}</span>
                  </button>
                )
              })}
            </div>
          </fieldset>

          <label className="text-xs font-semibold text-slate-700">
            Custom role or stream
            <input
              className={field}
              value={role}
              onChange={(e) => {
                setRole(e.target.value)
                setActiveStream('')
              }}
              maxLength={100}
              placeholder="Frontend Developer"
            />
          </label>

          <label className="text-xs font-semibold text-slate-700">
            Interview title
            <input
              className={field}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              maxLength={100}
              placeholder={`${role.trim() || 'Role'} mock interview`}
            />
          </label>
        </div>

        {error && (
          <p role="alert" className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-700">
            {error}
          </p>
        )}

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4">
          <p className="text-xs text-slate-500">
            {role.trim() || 'Role'} · {experienceLevel} · {roundTypes.length} rounds · {language}
          </p>
          <button
            type="submit"
            disabled={busy}
            className="h-10 rounded-xl bg-indigo-600 px-5 text-xs font-semibold text-white shadow-xs transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {busy ? 'Starting…' : 'Start interview'}
          </button>
        </div>
      </div>

      <aside className="space-y-4">
        <section className="rounded-2xl border border-slate-200/90 bg-white p-4 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
          <h2 className="text-xs font-semibold text-slate-900">Quick templates</h2>
          <div className="mt-2.5 grid gap-1.5">
            {templates.map((template) => (
              <button
                key={template.name}
                type="button"
                onClick={() => selectTemplate(template)}
                className="flex items-center justify-between gap-2 rounded-xl px-2.5 py-2 text-left transition hover:bg-slate-50"
              >
                <span className="min-w-0">
                  <span className="block truncate text-xs font-medium text-slate-900">{template.name}</span>
                  <span className="block truncate text-[11px] text-slate-500">{template.detail}</span>
                </span>
                <span className="shrink-0 rounded-lg border border-slate-200 bg-white px-2 py-0.5 text-[10px] font-medium text-indigo-600">
                  Use
                </span>
              </button>
            ))}
          </div>
        </section>

        <section className="rounded-2xl border border-indigo-100 bg-indigo-50/70 p-4">
          <p className="text-xs font-semibold text-indigo-700">Multilingual voice</p>
          <p className="mt-1 text-[11px] leading-4 text-slate-600">
            Questions are asked in English. You can speak in English or your selected Indian language.
          </p>
        </section>
      </aside>
    </form>
  )
}
