/**
 * The registration draft, kept in session storage so a reload, a slip of the
 * back button or signing in with Google (a redirect away and back) does not
 * lose twenty minutes of typing. It lives only for the tab's session and is
 * cleared on a successful submit. Photos are stored as their uploaded media
 * keys, never as image data.
 *
 * The one storage key holds a list of drafts, one per registration: an
 * ordinary one (no `claimId`) and one per claimed charity. A claim's draft
 * carries the id of the charity it claims and is only ever read back for that
 * claim, and writing or clearing one never touches another, so opening a
 * claim link does not throw away an unfinished registration. A single draft
 * stored by an older page is read as a list of one. Drafts written before
 * sign-in moved to Clerk also carry the old `accountEmail`, which is ignored.
 *
 * What comes back is untrusted (an older version of the page, a hand edit),
 * so it is checked field by field before it is used.
 */

import { isCategoryId } from '@shared/catalog'

import { STORAGE_KEYS } from '@/config/site'
import type { ProfileForm } from '@/components/profile-editor/form-model'

export interface RegisterDraft {
  readonly version: 1
  readonly step: number
  readonly form: ProfileForm
  /** The imported charity this draft claims; absent for a new registration. */
  readonly claimId?: string
}

type Obj = Record<string, unknown>
const isObj = (v: unknown): v is Obj => typeof v === 'object' && v !== null && !Array.isArray(v)
const strings = (v: unknown, keys: readonly string[]): boolean => isObj(v) && keys.every((k) => typeof v[k] === 'string')
const isPlace = (v: unknown): boolean => strings(v, ['address', 'hours']) && typeof (v as Obj).enabled === 'boolean'
const arrayOf = (v: unknown, item: (x: unknown) => boolean): boolean => Array.isArray(v) && v.every(item)

const isLocation = (v: unknown): boolean =>
  v === null || (isObj(v) && typeof v.lat === 'number' && typeof v.lng === 'number')

const isDelivery = (v: unknown): boolean =>
  isObj(v) &&
  isPlace(v.inPerson) &&
  isPlace(v.dropOff) &&
  typeof v.lockersEnabled === 'boolean' &&
  arrayOf(v.parcelLockers, (l) => strings(l, ['provider', 'name', 'address'])) &&
  strings(v.post, ['address']) &&
  typeof (v.post as Obj).enabled === 'boolean'

export const isProfileForm = (v: unknown): v is ProfileForm =>
  isObj(v) &&
  strings(v.organization, ['name', 'legalName', 'regNumber', 'legalForm', 'email', 'phone', 'website', 'facebook', 'instagram']) &&
  typeof (v.organization as Obj).publicBenefit === 'boolean' &&
  strings(v.contactPerson, ['firstName', 'lastName', 'email', 'phone']) &&
  strings(v.address, ['street', 'city', 'postalCode']) &&
  isLocation(v.location) &&
  // A category id renamed or removed since the draft was written would throw on render.
  (v.category === '' || isCategoryId(v.category)) &&
  typeof v.description === 'string' &&
  arrayOf(v.photos, (p) => typeof p === 'string') &&
  typeof v.logo === 'string' &&
  arrayOf(v.needs, (n) => isObj(n) && typeof n.itemId === 'string' && typeof n.urgent === 'boolean') &&
  isDelivery(v.delivery) &&
  arrayOf(v.sponsors, (s) => strings(s, ['name']))

export const isRegisterDraft = (v: unknown): v is RegisterDraft =>
  isObj(v) &&
  v.version === 1 &&
  typeof v.step === 'number' &&
  Number.isInteger(v.step) &&
  v.step >= 0 &&
  (v.claimId === undefined || (typeof v.claimId === 'string' && v.claimId !== '')) &&
  isProfileForm(v.form)

const store = (): Storage | null => {
  try {
    return typeof window === 'undefined' ? null : window.sessionStorage
  } catch {
    return null
  }
}

const readAll = (): readonly RegisterDraft[] => {
  const raw = (() => {
    try {
      return store()?.getItem(STORAGE_KEYS.registerDraft) ?? null
    } catch {
      return null
    }
  })()
  if (raw === null) return []
  try {
    const parsed: unknown = JSON.parse(raw)
    if (isRegisterDraft(parsed)) return [parsed]
    if (isObj(parsed) && parsed.version === 1 && Array.isArray(parsed.drafts)) return parsed.drafts.filter(isRegisterDraft)
    return []
  } catch {
    return []
  }
}

/** Replaces the stored list; an empty one removes the key. Returns whether it was stored. */
const writeAll = (drafts: readonly RegisterDraft[]): boolean => {
  const target = store()
  if (target === null) return false
  if (drafts.length === 0) {
    target.removeItem(STORAGE_KEYS.registerDraft)
    return true
  }
  target.setItem(STORAGE_KEYS.registerDraft, JSON.stringify({ version: 1, drafts }))
  return true
}

const othersThan = (drafts: readonly RegisterDraft[], claimId: string | undefined): readonly RegisterDraft[] =>
  drafts.filter((d) => d.claimId !== claimId)

/** The draft for this registration (`claimId`: the claim's charity, or none), or `null`. */
export const readDraft = (claimId?: string): RegisterDraft | null => {
  const found = readAll().find((d) => d.claimId === claimId)
  if (found === undefined) return null
  const { version, step, form } = found
  return claimId === undefined ? { version, step, form } : { version, step, form, claimId }
}

/** Stores this draft in place of its own registration's, leaving every other. Returns whether it was stored; a full or blocked storage just means no draft. */
export const writeDraft = (draft: RegisterDraft): boolean => {
  try {
    return writeAll([...othersThan(readAll(), draft.claimId), draft])
  } catch {
    return false
  }
}

/** Removes this registration's draft (`claimId`, or the ordinary one), leaving every other. */
export const clearDraft = (claimId?: string): void => {
  try {
    writeAll(othersThan(readAll(), claimId))
  } catch (err) {
    // The draft is unreachable either way, which is the state wanted.
    console.warn('[register] could not clear the draft', err)
  }
}
