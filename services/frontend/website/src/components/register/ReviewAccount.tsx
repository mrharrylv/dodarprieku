import { useState } from 'react'
import { useTranslation } from 'react-i18next'

import { Button } from '@/components/ui/Button'
import { useSiteAuth } from '@/hooks/useSiteAuth'

/**
 * Inside the review step's form: who the application goes in as. Signed in,
 * the verified address and a way to use another account; otherwise a line
 * pointing at the sign-in, which `ReviewSignIn` puts under the form.
 */
export const ReviewAccount = () => {
  const { t } = useTranslation('register')
  const { status, email, signOut } = useSiteAuth()
  const [signingOut, setSigningOut] = useState(false)

  if (status === 'loading') return <p role="status" className="text-(--text-muted)">{t('review.checkingSignIn')}</p>
  if (status === 'signedOut' || email === undefined) return <p className="text-(--text-secondary)">{t('review.signInFirst')}</p>

  const useAnother = () => {
    setSigningOut(true)
    void signOut().finally(() => setSigningOut(false))
  }
  return (
    <div className="flex flex-wrap items-center gap-3">
      <p className="font-medium text-(--text-primary)">{t('review.signedInAs', { email })}</p>
      <Button variant="secondary" size="sm" loading={signingOut} onClick={useAnother}>{t('review.useAnother')}</Button>
    </div>
  )
}

/**
 * The sign-in, under the review step's form rather than in it: Clerk's
 * sign-in is a form of its own, and a form inside a form would hand its
 * submit to the wizard. Only while signed out.
 */
export const ReviewSignIn = () => {
  const { status, SignIn } = useSiteAuth()
  if (status !== 'signedOut') return null
  return (
    <section aria-labelledby="review-sign-in" className="rounded-(--radius-2xl) border border-(--border-subtle) bg-(--surface-raised) p-5 shadow-(--shadow-card) sm:p-8">
      <SignInHeading />
      <div className="mt-4">
        <SignIn />
      </div>
    </section>
  )
}

const SignInHeading = () => {
  const { t } = useTranslation('register')
  return (
    <h3 id="review-sign-in" className="font-display text-(length:--text-xl) text-(--text-primary)">
      {t('review.signInTitle')}
    </h3>
  )
}
