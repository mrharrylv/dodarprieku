import { useSiteAuth } from '@/hooks/useSiteAuth'

/** Tests only: what `useSiteAuth` says, as text, and the sign-in it offers. */
export const AuthProbe = () => {
  const { status, email, SignIn, signOut } = useSiteAuth()
  return (
    <div>
      <output aria-label="status">{status}</output>
      <output aria-label="email">{email ?? ''}</output>
      <button type="button" onClick={() => void signOut()}>probe-sign-out</button>
      {status === 'signedOut' && <SignIn />}
    </div>
  )
}
