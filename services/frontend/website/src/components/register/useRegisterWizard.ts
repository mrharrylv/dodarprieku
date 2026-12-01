import { useCallback, useEffect, useState } from 'react'

import type { PublicCharity } from '@shared/contracts'
import type { FieldErrors } from '@shared/validate'

import { EMPTY_FORM, type ProfileForm } from '@/components/profile-editor/form-model'
import { validateSections, validateWholeForm } from '@/components/profile-editor/sections'
import { useSiteAuth } from '@/hooks/useSiteAuth'
import { submitApplication, type ApiFailureKind } from '@/lib/account-api'
import { claimForm } from './claim-form'
import { clearDraft, readDraft, writeDraft } from './draft-storage'
import { clampStep, mapSubmitErrors, sectionsOfStep, validateReview } from './wizard-steps'

export type SubmitState =
  | { readonly kind: 'idle' }
  | { readonly kind: 'submitting' }
  | { readonly kind: 'failed'; readonly error: ApiFailureKind }
  /** Submitted signed out: the sign-in is under the form. Gone once someone is signed in. */
  | { readonly kind: 'signInNeeded' }
  | { readonly kind: 'done'; readonly email: string }

/**
 * Everything the wizard remembers: the step, the form, the review fields, the
 * errors shown, the submission. `restore` reads and keeps the session draft;
 * it is only true once the page has hydrated, because the prerendered page
 * knows nothing of this visitor's storage.
 *
 * `claim`: an imported charity this application asks to take over. Its public
 * profile fills the form in, the request carries its id, and its draft is
 * kept under that id (`draft-storage.ts`), so signing in with Google and
 * coming back finds it as it was.
 *
 * Submitting needs a signed-in person (`useSiteAuth`): the account is theirs,
 * by the verified email the API reads from the session, never one typed here.
 */
export const useRegisterWizard = (restore: boolean, claim?: PublicCharity) => {
  const auth = useSiteAuth()
  const keepDraft = restore
  const claimId = claim?.id
  const [initial] = useState(() => (keepDraft ? readDraft(claimId) : null))
  const [step, setStep] = useState(() => clampStep(initial?.step ?? 0))
  const [furthest, setFurthest] = useState(() => clampStep(initial?.step ?? 0))
  const [form, setForm] = useState<ProfileForm>(() => initial?.form ?? (claim === undefined ? EMPTY_FORM : claimForm(claim)))
  const [acceptTerms, setAcceptTerms] = useState(false)
  const [honeypot, setHoneypot] = useState('')
  const [errors, setErrors] = useState<FieldErrors>({})
  const [attempt, setAttempt] = useState(0)
  const [submit, setSubmit] = useState<SubmitState>({ kind: 'idle' })
  const [restored, setRestored] = useState(initial !== null)

  // The prerendered pass (restore false) never writes: it would overwrite the
  // visitor's draft with an empty one just before the hydrated wizard reads it.
  useEffect(() => {
    if (!keepDraft || submit.kind === 'done') return
    writeDraft(claimId === undefined ? { version: 1, step, form } : { version: 1, step, form, claimId })
  }, [keepDraft, claimId, step, form, submit.kind])

  const update = useCallback((fn: (f: ProfileForm) => ProfileForm) => setForm((f) => fn(f)), [])

  const goTo = (target: number) => {
    const next = clampStep(target)
    if (next > furthest) return
    setErrors({})
    setStep(next)
  }

  const fail = (found: FieldErrors) => {
    setErrors(found)
    setAttempt((n) => n + 1)
  }

  const next = () => {
    const found = validateSections(form, sectionsOfStep(step))
    if (Object.keys(found).length > 0) return fail(found)
    setErrors({})
    const target = clampStep(step + 1)
    setStep(target)
    setFurthest((f) => Math.max(f, target))
  }

  const back = () => goTo(step - 1)

  const send = async () => {
    const own = validateReview({ acceptTerms })
    const whole = validateWholeForm(form)
    if (!whole.ok || Object.keys(own).length > 0) {
      const mapped = mapSubmitErrors({ ...(whole.ok ? {} : whole.fields), ...own })
      setStep(mapped.step)
      return fail(mapped.errors)
    }
    // Signed out (or not known yet): the sign-in is right under the form, and the draft is kept.
    if (auth.status !== 'signedIn' || auth.email === undefined) {
      setSubmit({ kind: 'signInNeeded' })
      return
    }
    const email = auth.email
    setSubmit({ kind: 'submitting' })
    const result = await submitApplication({
      profile: whole.profile,
      acceptTerms: true,
      ...(claim === undefined ? {} : { claimCharityId: claim.id }),
      ...(honeypot === '' ? {} : { website: honeypot }),
    })
    if (result.ok) {
      if (keepDraft) clearDraft(claimId)
      setSubmit({ kind: 'done', email })
      return
    }
    setSubmit({ kind: 'failed', error: result.error })
    if (result.error === 'validation' && result.fields) {
      const mapped = mapSubmitErrors(result.fields)
      setStep(mapped.step)
      fail(mapped.errors)
    }
  }

  const startOver = () => {
    if (keepDraft) clearDraft(claimId)
    setForm(claim === undefined ? EMPTY_FORM : claimForm(claim))
    setAcceptTerms(false)
    setErrors({})
    setStep(0)
    setFurthest(0)
    setRestored(false)
    setSubmit({ kind: 'idle' })
  }

  // Signing in answers "Vispirms piesakieties", so the notice goes once someone is.
  const shownSubmit: SubmitState = submit.kind === 'signInNeeded' && auth.status === 'signedIn' ? { kind: 'idle' } : submit

  return {
    step, furthest, form, update, errors, attempt, submit: shownSubmit, restored,
    acceptTerms, setAcceptTerms, honeypot, setHoneypot,
    next, back, goTo, send, startOver, dismissRestored: () => setRestored(false),
  }
}

export type RegisterWizardState = ReturnType<typeof useRegisterWizard>
