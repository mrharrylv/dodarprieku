import type { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'

import { Alert } from '@/components/ui/Alert'
import { LOADING_AUTH, SiteAuthContext, fixedSiteAuth } from '@/context/site-auth'

/** Where the sign-in would be: a plain statement that it is off, never a form that cannot work. */
export const SignInUnavailable = () => {
  const { t } = useTranslation('account')
  return <Alert tone="warning" title={t('signIn.unavailable.title')}>{t('signIn.unavailable.body')}</Alert>
}

const UNAVAILABLE = fixedSiteAuth({ ...LOADING_AUTH, status: 'signedOut', SignIn: SignInUnavailable })

/** A production build without a Clerk key (`lib/auth-mode`): signed out, and the sign-in panel says why. */
export const UnavailableAuth = ({ children }: { children: ReactNode }) => (
  <SiteAuthContext.Provider value={UNAVAILABLE}>{children}</SiteAuthContext.Provider>
)
