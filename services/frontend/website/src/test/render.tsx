import { render as rtlRender, type RenderResult } from '@testing-library/react'
import type { ReactElement, ReactNode } from 'react'
import { I18nextProvider } from 'react-i18next'
import { MemoryRouter } from 'react-router-dom'

import { LOADING_AUTH, SiteAuthContext, fixedSiteAuth, type SiteAuth } from '@/context/site-auth'
import i18n from '@/i18n'

/**
 * Render a component inside every provider the app supplies.
 *
 * Tests that render a component bare pass while the real page throws, because
 * anything reaching for a router or a translation blows up outside its
 * provider. Going through this helper keeps the test environment honest about
 * what the component actually runs in.
 *
 * `auth` is the sign-in state (`test/auth.tsx` builds one); without it the
 * page sees what the prerender sees, `loading`.
 */
export const renderWithProviders = (
  ui: ReactElement,
  { route = '/', auth = LOADING_AUTH }: { route?: string; auth?: SiteAuth } = {},
): RenderResult => {
  const store = fixedSiteAuth(auth)
  const Wrapper = ({ children }: { children: ReactNode }) => (
    <I18nextProvider i18n={i18n}>
      <SiteAuthContext.Provider value={store}>
        <MemoryRouter initialEntries={[route]}>{children}</MemoryRouter>
      </SiteAuthContext.Provider>
    </I18nextProvider>
  )

  return rtlRender(ui, { wrapper: Wrapper })
}
