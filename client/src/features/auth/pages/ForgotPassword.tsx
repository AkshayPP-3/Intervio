import { Link } from 'react-router-dom'

export function ForgotPassword() {
  return (
    <>
      <h2 className="text-sm font-bold text-slate-900">Forgot your password?</h2>
      <p className="mt-2 text-xs leading-5 text-slate-600">
        Password reset by email is not available yet. You can create a new account with a different email, or
        ask the Intervio administrator to reset your password.
      </p>
      <div className="mt-4 flex gap-3 text-[11px]">
        <Link to="/login" className="font-semibold text-indigo-600 hover:text-indigo-700">
          Back to sign in
        </Link>
        <Link to="/register" className="text-slate-500 hover:text-indigo-600">
          Create an account
        </Link>
      </div>
    </>
  )
}
