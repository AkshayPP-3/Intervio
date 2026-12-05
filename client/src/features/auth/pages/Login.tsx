import { Link } from 'react-router-dom'
import { AuthForm } from '../components/AuthForm'
import { useAuth } from '../../../hooks/useAuth'

export function Login() {
  const { login } = useAuth()
  return (
    <>
      <h2 className="mb-4 text-sm font-bold text-slate-900">Sign in</h2>
      <AuthForm mode="login" onSubmit={({ email, password }) => login({ email, password })} />
      <div className="mt-4 flex items-center justify-between text-[11px]">
        <Link to="/forgot-password" className="text-slate-500 hover:text-indigo-600">
          Forgot password?
        </Link>
        <Link to="/register" className="font-semibold text-indigo-600 hover:text-indigo-700">
          Create an account
        </Link>
      </div>
    </>
  )
}
