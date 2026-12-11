/**
 * Local development without a Clerk key (`make run`): type an email, and the
 * API's Dev verifier trusts `Authorization: Dev <email>`. A deployed API never
 * accepts that scheme, and a production build never mounts this.
 */
import { useCallback, useMemo, useState, type FormEvent, type ReactNode } from 'react'
import { DEV_AUTH_SCHEME } from '@shared/contracts'
import { isEmail, normaliseEmail } from '@shared/validate'
import { Button, Field, inputClass } from '../components/ui'
import { lv } from '../i18n/lv'
import { Notice } from '../pages/AuthShell'
import { SessionProvider, type AdminSession, type SignInViewProps } from './session'

export const DEV_EMAIL_KEY = 'dodarprieku.admin.dev-email'

const readStored = (): string | undefined => {
  try {
    return window.sessionStorage.getItem(DEV_EMAIL_KEY) ?? undefined
  } catch (error) {
    console.warn('[dev-session] sessionStorage unavailable', error)
    return undefined
  }
}

const writeStored = (email: string | undefined): void => {
  try {
    if (email === undefined) window.sessionStorage.removeItem(DEV_EMAIL_KEY)
    else window.sessionStorage.setItem(DEV_EMAIL_KEY, email)
  } catch (error) {
    console.warn('[dev-session] sessionStorage unavailable', error)
  }
}

export const devAuthorization = (email: string): string => `${DEV_AUTH_SCHEME} ${email}`

const DevSignInForm = ({ onSignIn }: { readonly onSignIn: (email: string) => void }) => {
  const [email, setEmail] = useState('')
  const [error, setError] = useState<string | undefined>()
  const submit = (event: FormEvent) => {
    event.preventDefault()
    const value = normaliseEmail(email)
    if (!isEmail(value)) {
      setError(lv.auth.devInvalid)
      return
    }
    onSignIn(value)
  }
  return (
    <form onSubmit={submit} className="space-y-4" noValidate>
      <Notice tone="info">{lv.auth.devNotice}</Notice>
      {error && <Notice tone="error">{error}</Notice>}
      <Field label={lv.auth.email}>
        {(p) => <input {...p} type="email" autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} className={inputClass} />}
      </Field>
      <Button type="submit" variant="primary" className="w-full">
        {lv.auth.devSubmit}
      </Button>
    </form>
  )
}

export const DevSession = ({ children }: { readonly children: ReactNode }) => {
  const [email, setEmail] = useState<string | undefined>(readStored)

  const signIn = useCallback((value: string) => {
    writeStored(value)
    setEmail(value)
  }, [])

  const signOut = useCallback(async () => {
    writeStored(undefined)
    setEmail(undefined)
  }, [])

  const SignInView = useMemo(() => {
    const View = (_: SignInViewProps) => <DevSignInForm onSignIn={signIn} />
    return View
  }, [signIn])

  const session = useMemo<AdminSession>(
    () => ({
      status: email ? 'signedIn' : 'signedOut',
      email,
      getAuthorization: async () => (email ? devAuthorization(email) : undefined),
      signOut,
      SignInView,
    }),
    [email, signOut, SignInView],
  )
  return <SessionProvider session={session}>{children}</SessionProvider>
}
