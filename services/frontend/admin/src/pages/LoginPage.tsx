import { Navigate, useLocation } from 'react-router-dom'
import { Button, Skeleton } from '../components/ui'
import { useAuth } from '../context/auth'
import { fmt, lv } from '../i18n/lv'
import { PATHS } from '../paths'
import { useSession } from '../session/session'
import { AuthShell, Notice } from './AuthShell'

/** Signed in with Clerk but not let in: why, and a way out (or a retry). */
const Denied = ({ email, message, canRetry }: { readonly email: string | undefined; readonly message: string; readonly canRetry: boolean }) => {
  const { logout, retry } = useAuth()
  return (
    <>
      <Notice tone="error">{message}</Notice>
      {email && <p className="mb-4 text-sm text-[var(--text-secondary)]">{fmt(lv.auth.signedInAs, { email })}</p>}
      <div className="flex flex-col gap-2">
        {canRetry && (
          <Button type="button" variant="primary" className="w-full" onClick={retry}>
            {lv.app.retry}
          </Button>
        )}
        <Button type="button" className="w-full" onClick={() => void logout()}>
          {lv.auth.useAnother}
        </Button>
      </div>
    </>
  )
}

export const LoginPage = () => {
  const { state } = useAuth()
  const { SignInView } = useSession()
  const location = useLocation()
  const from = (location.state as { from?: string } | null)?.from ?? PATHS.dashboard

  if (state.status === 'admin') return <Navigate to={from} replace />

  return (
    <AuthShell title={lv.auth.title} intro={lv.auth.intro}>
      {state.status === 'checking' && <Skeleton rows={3} />}
      {state.status === 'denied' && <Denied email={state.email} message={state.message} canRetry={state.canRetry} />}
      {state.status === 'anonymous' && (
        <>
          {state.notice === 'expired' && <Notice tone="info">{lv.auth.expired}</Notice>}
          {state.notice === 'loggedOut' && <Notice tone="info">{lv.auth.loggedOut}</Notice>}
          <SignInView redirectTo={from} />
        </>
      )}
    </AuthShell>
  )
}
