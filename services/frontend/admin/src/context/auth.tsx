/**
 * Who is signed in, as far as the portal is concerned. The session (Clerk, or
 * the local Dev fallback) proves who the browser is; /auth/me says whether
 * that email is an admin here. Any later 401 means the API stopped accepting
 * the session: it is ended and the login page says so.
 */
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import type { Me } from '@shared/contracts'
import { lv } from '../i18n/lv'
import { client as defaultClient, isApiError, type Client } from '../lib/api'
import { errorMessage } from '../lib/errors'
import { useSession } from '../session/session'
import { useApi } from './api'

export type AuthNotice = 'expired' | 'loggedOut' | undefined

export type AuthState =
  | { readonly status: 'checking' }
  | { readonly status: 'anonymous'; readonly notice: AuthNotice }
  /** Signed in with Clerk, but not let in: not an admin, or the API refused or failed. */
  | { readonly status: 'denied'; readonly email: string | undefined; readonly message: string; readonly canRetry: boolean }
  | { readonly status: 'admin'; readonly me: Me }

interface AuthApi {
  readonly state: AuthState
  readonly logout: () => Promise<void>
  readonly retry: () => void
}

const AuthContext = createContext<AuthApi | undefined>(undefined)

interface ProviderProps {
  readonly children: ReactNode
  readonly client?: Client
}

const deniedFor = (email: string | undefined, error: unknown): AuthState => {
  if (isApiError(error) && (error.code === 'unauthorized' || error.code === 'forbidden')) {
    return { status: 'denied', email, message: lv.auth.rejected, canRetry: false }
  }
  return { status: 'denied', email, message: errorMessage(error), canRetry: true }
}

/** The /auth/me answer for one signed-in email and attempt. */
interface Probe {
  readonly key: string
  readonly state: AuthState
}

export const AuthProvider = ({ children, client = defaultClient }: ProviderProps) => {
  const api = useApi()
  const { status, email, getAuthorization, signOut } = useSession()
  const [probe, setProbe] = useState<Probe | undefined>()
  const [attempt, setAttempt] = useState(0)
  const [notice, setNotice] = useState<AuthNotice>(undefined)
  /** Set from logout or a 401 until the session reports signed out. */
  const [ending, setEnding] = useState(false)
  const key = `${email ?? ''}#${attempt}`

  useEffect(() => {
    client.setAuthorization(getAuthorization)
    return () => client.setAuthorization(undefined)
  }, [client, getAuthorization])

  useEffect(() => {
    if (status !== 'signedIn') return
    let live = true
    api.me().then(
      (me) => {
        if (!live) return
        setProbe({
          key,
          state:
            me.role === 'admin'
              ? { status: 'admin', me }
              : { status: 'denied', email: me.email, message: lv.auth.notAdmin, canRetry: false },
        })
      },
      (error: unknown) => {
        if (live) setProbe({ key, state: deniedFor(email, error) })
      },
    )
    return () => {
      live = false
    }
  }, [api, status, email, key])

  const endSession = useCallback(
    async (next: AuthNotice) => {
      setNotice(next)
      setEnding(true)
      setProbe(undefined)
      try {
        await signOut()
      } catch (error) {
        console.warn('[auth] sign-out failed', error)
      } finally {
        setEnding(false)
      }
    },
    [signOut],
  )

  useEffect(() => {
    client.setUnauthorizedHandler(() => void endSession('expired'))
    return () => client.setUnauthorizedHandler(undefined)
  }, [client, endSession])

  const logout = useCallback(() => endSession('loggedOut'), [endSession])
  const retry = useCallback(() => setAttempt((n) => n + 1), [])

  const state = useMemo<AuthState>(() => {
    if (status === 'loading') return { status: 'checking' }
    if (status === 'signedOut' || ending) return { status: 'anonymous', notice }
    return probe?.key === key ? probe.state : { status: 'checking' }
  }, [status, ending, notice, probe, key])

  const value = useMemo(() => ({ state, logout, retry }), [state, logout, retry])
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export const useAuth = (): AuthApi => {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth outside AuthProvider')
  return ctx
}
