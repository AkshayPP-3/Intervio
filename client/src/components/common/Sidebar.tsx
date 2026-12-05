import { NavLink } from 'react-router-dom'

const navItems = [
  { name: 'Dashboard', path: '/dashboard', icon: 'dashboard' },
  { name: 'Interviews', path: '/interviews', icon: 'mic' },
  { name: 'Practice', path: '/practice', icon: 'practice' },
  { name: 'AI Assistant', path: '/ai-assistant', icon: 'spark' },
  { name: 'Reports', path: '/reports', icon: 'reports' },
  { name: 'Resume', path: '/resume', icon: 'resume' },
  { name: 'Leaderboard', path: '/leaderboard', icon: 'trophy' },
  { name: 'Settings', path: '/settings', icon: 'settings' },
]

function NavIcon({ type }: { type: string }) {
  const common = {
    width: 15,
    height: 15,
    viewBox: '0 0 24 24',
    fill: 'none',
    stroke: 'currentColor',
    strokeWidth: 1.8,
    strokeLinecap: 'round' as const,
    strokeLinejoin: 'round' as const,
  }
  if (type === 'dashboard')
    return (
      <svg {...common}>
        <rect x="3" y="3" width="7" height="7" rx="1.5" />
        <rect x="14" y="3" width="7" height="7" rx="1.5" />
        <rect x="3" y="14" width="7" height="7" rx="1.5" />
        <rect x="14" y="14" width="7" height="7" rx="1.5" />
      </svg>
    )
  if (type === 'mic')
    return (
      <svg {...common}>
        <rect x="9" y="2" width="6" height="11" rx="3" />
        <path d="M5 10a7 7 0 0 0 14 0M12 17v4M8 21h8" />
      </svg>
    )
  if (type === 'practice')
    return (
      <svg {...common}>
        <rect x="4" y="4" width="16" height="16" rx="2" />
        <path d="M8 9h8M8 13h6M8 17h4" />
      </svg>
    )
  if (type === 'spark')
    return (
      <svg {...common}>
        <path d="m12 3 1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8L12 3Z" />
        <path d="m19 16 .7 2.3L22 19l-2.3.7L19 22l-.7-2.3L16 19l2.3-.7L19 16Z" />
      </svg>
    )
  if (type === 'reports')
    return (
      <svg {...common}>
        <path d="M5 20V11M12 20V5M19 20v-8" />
      </svg>
    )
  if (type === 'resume')
    return (
      <svg {...common}>
        <path d="M6 3h8l4 4v14H6z" />
        <path d="M14 3v4h4M9 12h6M9 16h6" />
      </svg>
    )
  if (type === 'trophy')
    return (
      <svg {...common}>
        <path d="M8 4h8v4a4 4 0 0 1-8 0V4ZM12 12v5M8 21h8M9 17h6v4H9zM8 6H4v2a4 4 0 0 0 4 4M16 6h4v2a4 4 0 0 1-4 4" />
      </svg>
    )
  return (
    <svg {...common}>
      <circle cx="12" cy="12" r="3" />
      <path d="M19.4 15a1.7 1.7 0 0 0 .3 1.9l.1.1-1.8 1.8-.1-.1a1.7 1.7 0 0 0-1.9-.3 1.7 1.7 0 0 0-1 1.6v.2h-2.6V20a1.7 1.7 0 0 0-1-1.6 1.7 1.7 0 0 0-1.9.3l-.1.1L7.6 17l.1-.1a1.7 1.7 0 0 0 .3-1.9 1.7 1.7 0 0 0-1.6-1H6v-2.6h.4a1.7 1.7 0 0 0 1.6-1 1.7 1.7 0 0 0-.3-1.9l-.1-.1 1.8-1.8.1.1a1.7 1.7 0 0 0 1.9.3 1.7 1.7 0 0 0 1-1.6V5H15v.4a1.7 1.7 0 0 0 1 1.6 1.7 1.7 0 0 0 1.9-.3l.1-.1 1.8 1.8-.1.1a1.7 1.7 0 0 0-.3 1.9 1.7 1.7 0 0 0 1.6 1h.2V14H21a1.7 1.7 0 0 0-1.6 1Z" />
    </svg>
  )
}

type SidebarProps = {
  open?: boolean
  onClose?: () => void
}

export function Sidebar({ open = false, onClose }: SidebarProps) {
  const content = (
    <div className="flex h-full flex-col bg-white px-3 py-4">
      <div className="flex h-10 items-center justify-between px-3">
        <span className="text-lg font-bold tracking-tight text-indigo-700">Intervio</span>
        {onClose && (
          <button
            type="button"
            onClick={onClose}
            aria-label="Close menu"
            className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700 md:hidden"
          >
            ✕
          </button>
        )}
      </div>

      <nav className="mt-4 flex flex-1 flex-col gap-1" aria-label="Main navigation">
        {navItems.map((item) => (
          <NavLink
            key={item.name}
            to={item.path}
            end={item.path === '/dashboard'}
            onClick={onClose}
            className={({ isActive }) =>
              `flex h-10 items-center gap-3 rounded-xl px-3 text-[13px] transition ${
                isActive
                  ? 'bg-indigo-50 font-semibold text-indigo-700'
                  : 'font-medium text-slate-600 hover:bg-slate-100 hover:text-slate-900'
              }`
            }
          >
            <span className="flex w-4 shrink-0 justify-center">
              <NavIcon type={item.icon} />
            </span>
            <span>{item.name}</span>
          </NavLink>
        ))}
      </nav>

      <div className="mt-4 rounded-xl border border-emerald-200/80 bg-emerald-50/70 p-3.5">
        <p className="text-xs font-semibold text-teal-800">Daily goal</p>
        <p className="mt-0.5 text-[11px] leading-4 text-teal-700/90">1 interview or 3 practice sets</p>
        <div className="mt-2.5 h-1.5 overflow-hidden rounded-full bg-emerald-200/70">
          <div className="h-full w-1/3 rounded-full bg-teal-600" />
        </div>
      </div>
    </div>
  )

  return (
    <>
      <aside className="hidden w-56 shrink-0 border-r border-slate-200 bg-white md:sticky md:top-0 md:block md:h-screen">
        {content}
      </aside>

      {open && (
        <div className="fixed inset-0 z-40 flex md:hidden">
          <div className="fixed inset-0 bg-slate-900/30 backdrop-blur-[1px]" onClick={onClose} />
          <aside className="relative z-10 h-full w-64 border-r border-slate-200 bg-white shadow-xl">
            {content}
          </aside>
        </div>
      )}
    </>
  )
}
