import { useState } from 'react'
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
  { name: 'Campus placement', detail: 'Full mock · Beginner', role: 'Software Engineer', difficulty: 'Beginner' },
  { name: 'Product company', detail: 'Technical · Advanced', role: 'Product Engineer', difficulty: 'Advanced' },
  { name: 'Service company', detail: 'Full mock · Intermediate', role: 'Software Developer', difficulty: 'Intermediate' },
  { name: 'Startup specialist', detail: 'HR and Behavioural · Intermediate', role: 'Startup Specialist', difficulty: 'Intermediate' },
]

const roundOptions = [
  { type: 'APTITUDE', name: 'Aptitude and Assessment', detail: 'Quantitative, logical and verbal assessment' },
  { type: 'TECHNICAL_MCQ', name: 'Technical MCQ', detail: 'Core CS, programming and web fundamentals' },
  { type: 'CODING', name: 'Coding Round', detail: 'DSA problem solving with an AI code review' },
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

type InterviewSetupProps = {
  /** Pre-select a role, e.g. from a link like /interviews/new?role=Backend%20Developer */
  initialRole?: string
}

/** The "configure an interview" form. Used on the Interviews and New interview pages. */
export function InterviewSetup({ initialRole }: InterviewSetupProps) {
  const navigate = useNavigate()
  const startRole = initialRole?.trim() || 'Software Engineer'
  const [title, setTitle] = useState('')
  const [role, setRole] = useState(startRole)
  const [difficulty, setDifficulty] = useState('Beginner')
  const [language, setLanguage] = useState('English')
  const [experienceLevel, setExperienceLevel] = useState('Fresher')
  const [interviewStyle, setInterviewStyle] = useState('Generic')
  const [roundTypes, setRoundTypes] = useState<string[]>([...defaultFresherRounds])
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [activeStream, setActiveStream] = useState(() => streams.find((s) => s.role === startRole)?.name ?? '')

  function selectStream(stream: (typeof streams)[number]) {
    setActiveStream(stream.name)
    setRole(stream.role)
  }

  function moveRound(type: string, offset: number) {
    setRoundTypes((current) => {
      const from = current.indexOf(type)
      const to = from + offset
      if (from < 0 || to < 0 || to >= current.length) return current
      const fromValue = current[from]
      const toValue = current[to]
      if (fromValue === undefined || toValue === undefined) return current
      const next = [...current]
      next[from] = toValue
      next[to] = fromValue
      return next
    })
  }

  function selectTemplate(template: (typeof templates)[number]) {
    setRole(template.role)
    setActiveStream('')
    setDifficulty(template.difficulty)
    setExperienceLevel(template.difficulty === 'Advanced' ? 'Experienced' : template.difficulty)
  }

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
    'mt-1 h-9 w-full rounded-md border border-slate-700 bg-slate-900 px-3 text-xs text-slate-100 outline-none focus:border-blue-400'

  return (
    <form onSubmit={(e) => void start(e)} className="mt-5 grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_220px]">
        <div className="min-w-0">
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 xl:grid-cols-3">
            {streams.map((stream) => {
              const active = activeStream === stream.name
              return (
                <button
                  key={stream.name}
                  type="button"
                  onClick={() => selectStream(stream)}
                  className={`min-h-72px rounded-md border p-3 text-left transition ${
                    active
                      ? 'border-blue-400/70 bg-slate-800/90 shadow-[0_0_0_1px_rgba(96,165,250,0.12)]'
                      : 'border-slate-700/90 bg-slate-800/80 hover:border-slate-600 hover:bg-slate-800'
                  }`}
                >
                  <span className={`block text-xs font-semibold ${active ? 'text-blue-300' : 'text-slate-100'}`}>
                    {stream.name}
                  </span>
                  <span className="mt-1 block text-[11px] leading-4 text-slate-400">{stream.detail}</span>
                </button>
              )
            })}
          </div>

          <div className="mt-5 grid grid-cols-1 gap-x-3 gap-y-3 sm:grid-cols-2">
            <label className="text-[10px] font-semibold uppercase tracking-wide text-slate-400">
              Difficulty
              <span className="mt-1 flex h-9 items-center rounded-md border border-slate-700 bg-slate-900 p-1">
                {['Beginner', 'Intermediate', 'Advanced'].map((level) => (
                  <button
                    key={level}
                    type="button"
                    onClick={() => setDifficulty(level)}
                    className={`h-7 flex-1 rounded-md text-[11px] normal-case tracking-normal transition ${
                      difficulty === level ? 'bg-blue-500 text-white' : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    {level}
                  </button>
                ))}
              </span>
            </label>

            <label className="text-[10px] font-semibold uppercase tracking-wide text-slate-400">
              Your speaking language
              <select className={field} value={language} onChange={(e) => setLanguage(e.target.value)}>
                {LANGUAGES.map((l) => (
                  <option key={l}>{l}</option>
                ))}
              </select>
            </label>

            <label className="text-[10px] font-semibold uppercase tracking-wide text-slate-400">
              Experience level
              <select className={field} value={experienceLevel} onChange={(e) => setExperienceLevel(e.target.value)}>
                {['Fresher', 'Beginner', 'Intermediate', 'Experienced'].map((level) => (
                  <option key={level}>{level}</option>
                ))}
              </select>
            </label>

            <label className="text-[10px] font-semibold uppercase tracking-wide text-slate-400">
              Interview style
              <select className={field} value={interviewStyle} onChange={(e) => setInterviewStyle(e.target.value)}>
                {['Generic', 'Product-based', 'Service-based', 'Startup-style'].map((style) => (
                  <option key={style}>{style}</option>
                ))}
              </select>
            </label>

            <fieldset className="sm:col-span-2">
              <legend className="text-[10px] font-semibold uppercase tracking-wide text-slate-400">
                Interview rounds · {roundTypes.length} selected
              </legend>
              {roundTypes.length > 0 && (
                <ol aria-label="Selected round order" className="mt-2 flex flex-wrap gap-2">
                  {roundTypes.map((type, index) => {
                    const round = roundOptions.find((option) => option.type === type)
                    if (!round) return null
                    return (
                      <li key={type} className="flex items-center gap-1 rounded-md border border-blue-500/30 bg-blue-500/10 px-2 py-1">
                        <span className="text-[10px] text-blue-200">{index + 1}. {round.name}</span>
                        <button
                          type="button"
                          aria-label={`Move ${round.name} up`}
                          disabled={index === 0}
                          onClick={() => moveRound(type, -1)}
                          className="px-1 text-[10px] text-slate-300 disabled:opacity-30"
                        >
                          ↑
                        </button>
                        <button
                          type="button"
                          aria-label={`Move ${round.name} down`}
                          disabled={index === roundTypes.length - 1}
                          onClick={() => moveRound(type, 1)}
                          className="px-1 text-[10px] text-slate-300 disabled:opacity-30"
                        >
                          ↓
                        </button>
                      </li>
                    )
                  })}
                </ol>
              )}
              <div className="mt-1 grid grid-cols-1 gap-2 sm:grid-cols-2">
                {roundOptions.map((round) => {
                  const selected = roundTypes.includes(round.type)
                  return (
                    <button
                      key={round.type}
                      type="button"
                      aria-pressed={selected}
                      onClick={() =>
                        setRoundTypes((current) =>
                          selected
                            ? current.filter((type) => type !== round.type)
                            : [...current, round.type],
                        )
                      }
                      className={`rounded-md border p-2.5 text-left ${
                        selected
                          ? 'border-blue-400/70 bg-blue-500/10'
                          : 'border-slate-700 bg-slate-900 hover:border-slate-600'
                      }`}
                    >
                      <span className={`block text-[11px] font-semibold ${selected ? 'text-blue-300' : 'text-slate-200'}`}>
                        {selected ? '✓ ' : ''}{round.name}
                      </span>
                      <span className="mt-0.5 block text-[10px] leading-4 text-slate-400">{round.detail}</span>
                    </button>
                  )
                })}
              </div>
            </fieldset>

            <label className="sm:col-span-2 text-[10px] font-semibold uppercase tracking-wide text-slate-400">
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

            <label className="sm:col-span-2 text-[10px] font-semibold uppercase tracking-wide text-slate-400">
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
            <p role="alert" className="mt-3 rounded-md border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs text-red-300">
              {error}
            </p>
          )}

          <div className="mt-4 flex items-center justify-between">
            <p className="text-[11px] text-slate-500">
              {role.trim() || 'Role'} · {experienceLevel} · {interviewStyle} · {roundTypes.length} rounds · {language}
            </p>
            <button
              type="submit"
              disabled={busy}
              className="h-9 rounded-md bg-blue-500 px-4 text-xs font-semibold text-white transition hover:bg-blue-400 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {busy ? 'Starting…' : 'Start interview'}
            </button>
          </div>
        </div>

        <aside className="grid gap-3 lg:gap-4">
          <section className="rounded-lg border border-slate-800 bg-slate-800/70 p-3">
            <h2 className="text-[11px] font-semibold text-slate-100">Interview templates</h2>
            <div className="mt-2 grid gap-1.5">
              {templates.map((template) => (
                <button
                  key={template.name}
                  type="button"
                  onClick={() => selectTemplate(template)}
                  className="flex items-center justify-between gap-2 rounded-md px-2 py-2 text-left hover:bg-slate-700/60"
                >
                  <span className="min-w-0">
                    <span className="block truncate text-[11px] font-medium text-slate-100">{template.name}</span>
                    <span className="block truncate text-[10px] text-slate-400">{template.detail}</span>
                  </span>
                  <span className="shrink-0 rounded-md bg-slate-700 px-2 py-1 text-[9px] text-slate-300">Use</span>
                </button>
              ))}
            </div>
          </section>

          <section className="rounded-lg border border-slate-800 bg-slate-800/70 p-3">
            <h2 className="text-[11px] font-semibold text-slate-100">Before you start</h2>
            <ul className="mt-2 space-y-1.5 text-[10px] leading-4 text-slate-400">
              <li className="before:mr-1.5 before:text-slate-500 before:content-['▸']">Allow camera and microphone access</li>
              <li className="before:mr-1.5 before:text-slate-500 before:content-['▸']">Sit in a quiet, well-lit place</li>
              <li className="before:mr-1.5 before:text-slate-500 before:content-['▸']">Use headphones to reduce echo</li>
              <li className="before:mr-1.5 before:text-slate-500 before:content-['▸']">Questions are in English; speak in English or your selected Indian language</li>
            </ul>
          </section>
        </aside>
      </form>
  )
}
