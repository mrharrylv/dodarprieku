import { useTranslation } from 'react-i18next'

import { ROUTES } from '@/config/site'
import { useAccountSession } from '@/hooks/useAccountSession'
import { useLocale } from '@/hooks/useLocale'
import { useSiteAuth } from '@/hooks/useSiteAuth'
import { localePath } from '@/lib/locale-path'
import { Alert } from '@/components/ui/Alert'
import { Button, ButtonLink } from '@/components/ui/Button'
import { DockSkeleton } from '@/components/map/dock/DockSkeleton'
import { Dashboard } from './Dashboard'
import { COMMON_FAILURES, failureKey } from './format'

/** Signed in, and this is what to do next: sign out, and sometimes register. */
const SignedInNotice = ({
  tone,
  title,
  body,
  register = false,
  signingOut,
  onSignOut,
}: {
  tone: 'info' | 'warning'
  title: string
  body: string
  register?: boolean
  signingOut: boolean
  onSignOut: () => void
}) => {
  const { t } = useTranslation('account')
  const { locale } = useLocale()
  return (
    <Alert tone={tone} title={title}>
      <p>{body}</p>
      <span className="mt-3 flex flex-wrap gap-3">
        {register && <ButtonLink to={localePath(ROUTES.register, locale)} size="sm">{t('noAccount.register')}</ButtonLink>}
        <Button variant="secondary" size="sm" loading={signingOut} loadingLabel={t('loggingOut')} onClick={onSignOut}>
          {t('logout')}
        </Button>
      </span>
    </Alert>
  )
}

/**
 * "Mans konts" in its panel over the map (`/konts`): signed out, the sign-in
 * (Clerk's: Google, an email code or an SMS code, sign-up included); signed
 * in, the charity's account (status, stats, pledges, the profile editor with
 * the sponsor wall, the list request, sign-out). Someone signed in without an
 * organisation is offered the registration. The panel only opens in the
 * browser, so the session is asked for at once.
 */
export const AccountPanel = () => {
  const { t } = useTranslation('account')
  const { SignIn } = useSiteAuth()
  const { session, reload, replaceAccount, signOut, signingOut } = useAccountSession()
  const onSignOut = () => void signOut()

  switch (session.kind) {
    case 'loading':
      // The dock's own placeholder: it is still sliding in, and words swapping for the form would blink in it.
      return <DockSkeleton label={t('loading')} />
    case 'signedOut':
      return (
        <div className="space-y-6">
          <p className="text-(--text-secondary)">{t('signIn.intro')}</p>
          <SignIn />
        </div>
      )
    case 'error':
      return (
        <Alert tone="error" title={t('loadError.title')}>
          <p>{t(`failures.${failureKey(session.error, COMMON_FAILURES)}`)}</p>
          <Button variant="secondary" size="sm" className="mt-3" onClick={reload}>{t('retry')}</Button>
        </Alert>
      )
    case 'rejected':
      return <SignedInNotice tone="warning" title={t('rejected.title')} body={t('rejected.body')} signingOut={signingOut} onSignOut={onSignOut} />
    case 'noAccount':
      return (
        <SignedInNotice tone="info" title={t('noAccount.title')} body={t('noAccount.body', { email: session.me.email })}
          register signingOut={signingOut} onSignOut={onSignOut} />
      )
    case 'notCharity':
      return (
        <SignedInNotice tone="warning" title={t('notCharity.title')} body={t('notCharity.body', { email: session.me.email })}
          signingOut={signingOut} onSignOut={onSignOut} />
      )
    case 'ready':
      return <Dashboard me={session.me} account={session.account} onSaved={replaceAccount} onSignOut={onSignOut} signingOut={signingOut} />
  }
}
