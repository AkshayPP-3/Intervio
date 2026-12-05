type LoaderProps = {
  label?: string
  /** Fills the page, for route-level loading. */
  fullScreen?: boolean
}

export function Loader({ label = 'Loading…', fullScreen = false }: LoaderProps) {
  return (
    <div
      role="status"
      aria-live="polite"
      className={`flex items-center justify-center ${fullScreen ? 'min-h-screen bg-slate-50' : 'py-10'}`}
    >
      <div className="text-center">
        <div className="mx-auto size-7 animate-spin rounded-full border-2 border-slate-200 border-t-indigo-600" />
        <p className="mt-3 text-xs text-slate-500">{label}</p>
      </div>
    </div>
  )
}
