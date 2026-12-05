import { Navigate, Outlet, useLocation } from 'react-router-dom'
import { Footer } from '../components/common/Footer'
import { Loader } from '../components/ui/Loader'
import { useAuth } from '../hooks/useAuth'
import { APP_NAME } from '../utils/constants'

/** Centered card for login, register and password pages. */
export function AuthLayout() {
  const { status } = useAuth()
  const location = useLocation()
  const from = (location.state as { from?: string } | null)?.from

  if (status === 'loading') return <Loader fullScreen />
  if (status === 'authenticated') return <Navigate to={from ?? '/dashboard'} replace />

  return (
    <main className="flex min-h-screen flex-col bg-slate-50 text-slate-900">
      <div className="flex flex-1 items-center justify-center p-4">
        <div className="w-full max-w-sm">
          <div className="mb-6 text-center">
            <h1 className="text-2xl font-bold tracking-tight text-indigo-700">{APP_NAME}</h1>
            <p className="mt-1 text-xs text-slate-500">AI mock interviews in your own language</p>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <Outlet />
          </div>
        </div>
      </div>
      <Footer />
    </main>
  )
}
