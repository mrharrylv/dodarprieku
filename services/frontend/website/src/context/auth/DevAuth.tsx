import { useLayoutEffect, useMemo, useState, useSyncExternalStore, type FormEvent, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'

import { Alert } from '@/components/ui/Alert'
import { Button } from '@/components/ui/Button'
import { Input } from '@/components/ui/Field'
import { SiteAuthContext, type SiteAuth } from '@/context/site-auth'
import { devAuthorization, setAuthorizationProvider } from '@/lib/auth-header'
import { devEmail, devSignIn, devSignOut, subscribeDevSession } from './dev-session'
import { useProvideSiteAuth } from './useProvideSiteAuth'

/** The dev server's stand-in for Clerk's sign-in: one email field, no code, no password. */
export const DevSignIn = () => {
  const { t } = useTranslation('account')
  const [email, setEmail] = useState('')
  const [invalid, setInvalid] = useState(false)
  const submit = (event: FormEvent) => {
    event.preventDefault()
    setInvalid(!devSignIn(email))
  }
  return (
    <form noValidate onSubmit={submit} className="space-y-4">
      <Alert tone="info" title={t('signIn.dev.title')}>{t('signIn.dev.body')}</Alert>
      <Input label={t('signIn.dev.email')} type="email" autoComplete="email" required value={email}
        error={invalid ? t('signIn.dev.invalid') : undefined} onChange={(e) => setEmail(e.target.value)} />
      <Button type="submit">{t('signIn.dev.submit')}</Button>
    </form>
  )
}

/** Unknown while prerendering and hydrating; the stored address from then on. */
const serverSnapshot = (): string | null | undefined => undefined

const signOut = () => {
  devSignOut()
  return Promise.resolve()
}

/** The dev server's sign-in (`lib/auth-mode`): `Authorization: Dev <email>`, which only a local API accepts. */
export const DevAuth = ({ children }: { children: ReactNode }) => {
  const email = useSyncExternalStore(subscribeDevSession, devEmail, serverSnapshot)

  // A layout effect, so the header is there before any child's effect sends a request.
  useLayoutEffect(
    () => setAuthorizationProvider(() => {
      const current = devEmail()
      return Promise.resolve(current === null ? null : devAuthorization(current))
    }),
    [],
  )

  const value = useMemo<SiteAuth>(() => {
    const getToken = () => Promise.resolve(email ? devAuthorization(email) : null)
    if (email === undefined) return { status: 'loading', getToken, signOut, SignIn: DevSignIn }
    if (email === null) return { status: 'signedOut', getToken, signOut, SignIn: DevSignIn }
    return { status: 'signedIn', email, getToken, signOut, SignIn: DevSignIn }
  }, [email])

  const store = useProvideSiteAuth(value)
  return <SiteAuthContext.Provider value={store}>{children}</SiteAuthContext.Provider>
}
