import { render } from '@testing-library/react'
import type { ReactNode } from 'react'
import { MemoryRouter } from 'react-router-dom'
import { App } from '../App'
import { ApiProvider } from '../context/api'
import { AuthProvider } from '../context/auth'
import { ToastProvider } from '../context/toast'
import { createClient, endpoints } from '../lib/api'
import { ADMIN } from './fixtures'
import { mockFetch, ok, type Handler } from './fetch'
import { createFakeSession, type FakeSessionOptions } from './session'

/**
 * The whole app at `path`, signed in as admin unless the session or routes
 * say otherwise, over a mocked fetch and a fake sign-in session.
 */
export const renderApp = (path: string, routes: Record<string, Handler> = {}, session: FakeSessionOptions = {}) => {
  const fetchMock = mockFetch({
    'GET /api/auth/me': () => ok(ADMIN),
    'GET /api/admin/charities': () => ok([]),
    'GET /api/admin/list-requests': () => ok([]),
    ...routes,
  })
  const client = createClient({ fetchImpl: fetchMock.impl })
  const api = endpoints(client)
  const fake = createFakeSession(session)
  const wrap = (node: ReactNode) => (
    <MemoryRouter initialEntries={[path]}>
      <ToastProvider>
        <ApiProvider api={api}>
          <fake.Provider>
            <AuthProvider client={client}>{node}</AuthProvider>
          </fake.Provider>
        </ApiProvider>
      </ToastProvider>
    </MemoryRouter>
  )
  return { ...render(wrap(<App />)), calls: fetchMock.calls, client, signOut: fake.signOutSpy }
}
