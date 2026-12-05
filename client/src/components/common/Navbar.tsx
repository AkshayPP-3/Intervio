import { useCallback, useEffect, useRef, useState } from 'react'
import type { RefObject } from 'react'
import { useNavigate } from 'react-router-dom'
import { Avatar } from '../ui/Avatar'
import { useAuth } from '../../hooks/useAuth'
import { api, errorMessage } from '../../services/api'
import type { Interview } from '../../types/interview.types'

const PAGES = [
  { name: 'Dashboard', path: '/dashboard', words: 'home overview stats' },
  { name: 'Interviews', path: '/interviews', words: 'interview mock history start new' },
  { name: 'Practice', path: '/practice', words: 'aptitude coding dsa hr communication drill' },
  { name: 'AI Assistant', path: '/ai-assistant', words: 'chat intervio ai help bot' },
  { name: 'Reports', path: '/reports', words: 'report score feedback evaluation' },
  { name: 'Resume', path: '/resume', words: 'cv upload' },
  { name: 'Leaderboard', path: '/leaderboard', words: 'rank top best' },
  { name: 'Settings', path: '/settings', words: 'profile account language' },
]

function useClickOutside(ref: RefObject<HTMLElement | null>, onOutside: () => void) {
  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) onOutside()
    }
    document.addEventListener('mousedown', handler)
    return () => document.removeEventListener('mousedown', handler)
  }, [ref, onOutside])
}

function SearchBox() {
  const navigate = useNavigate()
  const [query, setQuery] = useState('')
  const [open, setOpen] = useState(false)
  const [active, setActive] = useState(0)
  const ref = useRef<HTMLDivElement>(null)
  const close = useCallback(() => setOpen(false), [])
  useClickOutside(ref, close)

  const q = query.trim().toLowerCase()
  const results = q ? PAGES.filter((p) => `${p.name} ${p.words}`.toLowerCase().includes(q)) : PAGES

  function go(path: string) {
    navigate(path)
    setQuery('')
    setOpen(false)
  }

  return (
    <div ref={ref} className="relative w-full max-w-md">
      <input
        aria-label="Search pages"
        value={query}
        placeholder="Search pages, e.g. resume, report"
        onFocus={() => setOpen(true)}
        onChange={(e) => {
          setQuery(e.target.value)
          setActive(0)
          setOpen(true)
        }}
        onKeyDown={(e) => {
          if (e.key === 'ArrowDown') {
            e.preventDefault()
            setActive((a) => Math.min(a + 1, results.length - 1))
          } else if (e.key === 'ArrowUp') {
            e.preventDefault()
            setActive((a) => Math.max(a - 1, 0))
          } else if (e.key === 'Enter' && results[active]) go(results[active].path)
          else if (e.key === 'Escape') setOpen(false)
        }}
        className="h-9 w-full rounded-xl border border-slate-200/80 bg-slate-100/80 px-3.5 text-xs text-slate-800 outline-none transition placeholder:text-slate-400 focus:border-indigo-400 focus:bg-white"
      />
      {open && (
        <ul className="absolute left-0 right-0 top-11 z-30 overflow-hidden rounded-xl border border-slate-200 bg-white shadow-lg">
          {results.length === 0 && <li className="px-3.5 py-2.5 text-xs text-slate-500">No pages match “{query}”</li>}
          {results.map((p, i) => (
            <li key={p.path}>
              <button
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => go(p.path)}
                className={`flex w-full items-center justify-between px-3.5 py-2.5 text-left text-xs ${
                  i === active ? 'bg-indigo-50 font-medium text-indigo-700' : 'text-slate-700 hover:bg-slate-50'
                }`}
              >
                {p.name}
                <span className="text-[11px] text-slate-400">{p.path}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

function Notifications() {
  const navigate = useNavigate()
  const [open, setOpen] = useState(false)
  const [items, setItems] = useState<Interview[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  const ref = useRef<HTMLDivElement>(null)
  const close = useCallback(() => setOpen(false), [])
  useClickOutside(ref, close)

  async function toggle() {
    const next = !open
    setOpen(next)
    if (!next) return
    setError(null)
    try {
      const all = await api.get<Interview[]>('/interviews')
      setItems(all.filter((i) => i.status === 'IN_PROGRESS'))
    } catch (e) {
      setError(errorMessage(e, 'Could not load notifications'))
    }
  }

  return (
    <div ref={ref} className="relative">
      <button
        aria-label="Notifications"
        aria-expanded={open}
        onClick={() => void toggle()}
        className="relative flex size-9 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-500 transition hover:bg-slate-50 hover:text-slate-800"
      >
        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
          <path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9" />
          <path d="M10 21h4" />
        </svg>
        {items && items.length > 0 && <span className="absolute right-1.5 top-1.5 size-2 rounded-full bg-indigo-600" />}
      </button>
      {open && (
        <div className="absolute right-0 top-11 z-30 w-72 rounded-xl border border-slate-200 bg-white p-3.5 shadow-lg">
          <p className="text-xs font-semibold text-slate-900">Notifications</p>
          {error && <p className="mt-2 text-xs text-red-600">{error}</p>}
          {!error && items === null && <p className="mt-2 text-xs text-slate-500">Loading…</p>}
          {!error && items && items.length === 0 && <p className="mt-2 text-xs text-slate-500">You are all caught up.</p>}
          {!error &&
            items?.map((i) => (
              <button
                key={i.id}
                onClick={() => {
                  setOpen(false)
                  navigate(`/interviews/${i.id}`)
                }}
                className="mt-2 block w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-left text-xs transition hover:bg-indigo-50/60"
              >
                <span className="font-semibold text-slate-900">{i.title}</span>
                <br />
                <span className="text-amber-700">Unfinished. Tap to continue.</span>
              </button>
            ))}
        </div>
      )}
    </div>
  )
}

function ProfileMenu() {
  const navigate = useNavigate()
  const { user, logout } = useAuth()
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)
  const close = useCallback(() => setOpen(false), [])
  useClickOutside(ref, close)

  return (
    <div ref={ref} className="relative">
      <button aria-label="Profile menu" aria-expanded={open} onClick={() => setOpen((o) => !o)} className="rounded-full">
        <Avatar name={user?.name} />
      </button>
      {open && (
        <div className="absolute right-0 top-11 z-30 w-56 rounded-xl border border-slate-200 bg-white p-2 shadow-lg">
          <div className="border-b border-slate-100 px-2.5 py-2">
            <p className="truncate text-xs font-semibold text-slate-900">{user?.name ?? 'Signed in'}</p>
            <p className="truncate text-[11px] text-slate-500">{user?.email}</p>
          </div>
          <button
            onClick={() => {
              setOpen(false)
              navigate('/settings')
            }}
            className="mt-1 block w-full rounded-lg px-2.5 py-2 text-left text-xs font-medium text-slate-700 hover:bg-slate-100"
          >
            Settings
          </button>
          <button
            onClick={() => {
              setOpen(false)
              logout()
            }}
            className="block w-full rounded-lg px-2.5 py-2 text-left text-xs font-medium text-red-600 hover:bg-red-50"
          >
            Sign out
          </button>
        </div>
      )}
    </div>
  )
}

type NavbarProps = {
  onOpenMenu?: () => void
}

export function Navbar({ onOpenMenu }: NavbarProps) {
  return (
    <header className="sticky top-0 z-20 flex h-14 items-center gap-3 border-b border-slate-200 bg-white px-4 md:px-6">
      {onOpenMenu && (
        <button
          type="button"
          onClick={onOpenMenu}
          aria-label="Open menu"
          className="flex size-9 items-center justify-center rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50 md:hidden"
        >
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="M4 6h16M4 12h16M4 18h16" />
          </svg>
        </button>
      )}
      <SearchBox />
      <div className="ml-auto flex items-center gap-2.5">
        <Notifications />
        <ProfileMenu />
      </div>
    </header>
  )
}
