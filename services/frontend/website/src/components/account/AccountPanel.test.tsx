import { fireEvent, screen, waitFor, within } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'

import { ACCOUNT, VALID_PROFILE } from '@/components/profile-editor/fixtures'
import { fail, mockApi, ok, type Reply } from '@/components/profile-editor/fetch-mock'
import { ROUTES } from '@/config/site'
import { signedInAs, signedOut } from '@/test/auth'
import { renderWithProviders } from '@/test/render'
import { AccountPanel } from './AccountPanel'
import { formatNumber } from './format'

vi.mock('@/components/location-picker/MapCanvas', () => ({ MapCanvas: () => <div /> }))

const ME = { email: 'anna@ulubele.lv', role: 'charity', charityId: 'c1' }
const PLEDGES = [
  { id: 'p1', charityId: 'c1', needs: ['sausa-bariba-suniem', 'custom:1'], anonymous: false, name: 'Jānis', message: 'Atnesīšu sestdien', createdAt: '2026-11-20T10:00:00Z' },
  { id: 'p2', charityId: 'c1', needs: ['sausa-bariba-suniem'], anonymous: true, createdAt: '2026-11-21T10:00:00Z' },
]

const loggedIn = (account = ACCOUNT, extra: Record<string, Reply | ((b: unknown) => Reply)> = {}) =>
  mockApi({
    'GET /api/auth/me': ok(ME),
    'GET /api/account': ok(account),
    'GET /api/account/pledges': ok(PLEDGES),
    ...extra,
  })

describe('AccountPanel, asking for the session', () => {
  it("shows the dock's quiet placeholder while the sign-in is still loading, and asks the API nothing", () => {
    const fetcher = vi.fn()
    vi.stubGlobal('fetch', fetcher)
    renderWithProviders(<AccountPanel />, { auth: signedInAs(ME.email) })
    const status = screen.getByRole('status')
    // The words are for a screen reader; what shows is the same pulse the dock's own placeholder has.
    expect(within(status).getByText('Ielādē...')).toHaveClass('sr-only')
    expect(status.querySelectorAll('[aria-hidden="true"].animate-pulse').length).toBeGreaterThan(0)
    expect(fetcher).not.toHaveBeenCalled()
  })

  it('keeps the placeholder while the account loads for someone signed in', () => {
    vi.stubGlobal('fetch', vi.fn(() => new Promise<Response>(() => undefined)))
    renderWithProviders(<AccountPanel />, { auth: signedInAs(ME.email) })
    expect(screen.getByRole('status')).toBeInTheDocument()
  })
})

describe('AccountPanel, signed out', () => {
  it("shows the sign-in in the panel, with no h1 of its own, and asks the API nothing", () => {
    const fetcher = vi.fn()
    vi.stubGlobal('fetch', fetcher)
    renderWithProviders(<AccountPanel />, { auth: signedOut() })
    expect(screen.getByTestId('sign-in')).toBeInTheDocument()
    expect(screen.getByText(/Piesakieties ar Google, e-pasta kodu vai SMS kodu/)).toBeInTheDocument()
    expect(screen.queryAllByRole('heading', { level: 1 })).toHaveLength(0)
    expect(fetcher).not.toHaveBeenCalled()
  })
})

describe('AccountPanel, signed in without an organisation here', () => {
  it('offers the registration and a sign-out', async () => {
    mockApi({ 'GET /api/auth/me': ok({ email: 'jauns@ulubele.lv', role: null }) })
    const auth = signedInAs('jauns@ulubele.lv')
    renderWithProviders(<AccountPanel />, { auth })
    expect(await screen.findByText('Jums vēl nav organizācijas')).toBeInTheDocument()
    expect(screen.getByText(/jauns@ulubele\.lv/)).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Reģistrēt organizāciju' })).toHaveAttribute('href', ROUTES.register)
    fireEvent.click(screen.getByRole('button', { name: 'Iziet' }))
    await waitFor(() => expect(auth.signOut).toHaveBeenCalledOnce())
  })

  it('tells an admin this is not their account page', async () => {
    mockApi({ 'GET /api/auth/me': ok({ email: 'admin@hagroup.lv', role: 'admin' }) })
    const auth = signedInAs('admin@hagroup.lv')
    renderWithProviders(<AccountPanel />, { auth })
    expect(await screen.findByText('Šis nav organizācijas konts')).toBeInTheDocument()
    expect(screen.queryByRole('link', { name: 'Reģistrēt organizāciju' })).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: 'Iziet' }))
    await waitFor(() => expect(auth.signOut).toHaveBeenCalledOnce())
  })

  it('treats an account the API forbids as not a charity', async () => {
    mockApi({ 'GET /api/auth/me': ok(ME), 'GET /api/account': fail(403, 'forbidden') })
    renderWithProviders(<AccountPanel />, { auth: signedInAs(ME.email) })
    expect(await screen.findByText('Šis nav organizācijas konts')).toBeInTheDocument()
  })

  it.each([
    ['the session check', { 'GET /api/auth/me': fail(401, 'unauthorized') }],
    ['the account', { 'GET /api/auth/me': ok(ME), 'GET /api/account': fail(401, 'unauthorized') }],
  ])('offers only a sign-out when the API refuses the session at %s', async (_what, handlers) => {
    mockApi(handlers)
    renderWithProviders(<AccountPanel />, { auth: signedInAs(ME.email) })
    expect(await screen.findByText('Pieteikšanos neizdevās apstiprināt')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Iziet' })).toBeInTheDocument()
  })

  it('offers a retry when loading fails', async () => {
    let calls = 0
    mockApi({ 'GET /api/auth/me': () => (calls++ === 0 ? fail(503, 'server') : ok({ email: ME.email, role: null })) })
    renderWithProviders(<AccountPanel />, { auth: signedInAs(ME.email) })
    expect(await screen.findByText('Kontu neizdevās ielādēt')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Mēģināt vēlreiz' }))
    expect(await screen.findByText('Jums vēl nav organizācijas')).toBeInTheDocument()
  })
})

describe('AccountPanel, signed in', () => {
  it('shows status, numbers, per-need counts and the pledges', async () => {
    loggedIn()
    renderWithProviders(<AccountPanel />, { auth: signedInAs(ME.email) })
    expect(await screen.findByText('Jūsu lapa ir publicēta')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Skatīt kartē' })).toHaveAttribute('href', '/organizacija/patversme-ulubele')
    const stats = screen.getByRole('region', { name: 'Skaitļi' })
    expect(within(stats).getByText(formatNumber(1234), { normalizer: (s) => s })).toBeInTheDocument()
    expect(within(stats).getByText('Skatījumi')).toBeInTheDocument()
    expect(within(stats).getByText('5 atzīmes')).toBeInTheDocument()
    expect(within(stats).getByText('Veļas mašīna')).toBeInTheDocument()

    const pledges = screen.getByRole('region', { name: 'Ziedotāju atzīmes' })
    expect(await within(pledges).findByText('Jānis')).toBeInTheDocument()
    expect(within(pledges).getByText('Anonīms')).toBeInTheDocument()
    expect(within(pledges).getByText('Atnesīšu sestdien')).toBeInTheDocument()
    expect(within(pledges).getByText(/Sausā barība suņiem, Veļas mašīna/)).toBeInTheDocument()
  })

  it.each([
    ['pending', 'Pieteikums gaida apstiprinājumu'],
    ['suspended', 'Lapa ir paslēpta no kartes'],
    ['rejected', 'Pieteikums nav apstiprināts'],
  ] as const)('explains the %s status, with no public link', async (status, title) => {
    loggedIn({ ...ACCOUNT, status })
    renderWithProviders(<AccountPanel />, { auth: signedInAs(ME.email) })
    expect(await screen.findByText(title)).toBeInTheDocument()
    expect(screen.queryByRole('link', { name: 'Skatīt kartē' })).not.toBeInTheDocument()
  })

  it('says a change is waiting, and opens the editor on it', async () => {
    const proposed = { ...VALID_PROFILE, organization: { ...VALID_PROFILE.organization, name: 'Ulubele (jaunais)' } }
    loggedIn({ ...ACCOUNT, pendingUpdate: { profile: proposed, submittedAt: '2026-11-24T08:00:00Z' } })
    renderWithProviders(<AccountPanel />, { auth: signedInAs(ME.email) })
    expect(await screen.findByText('Izmaiņas gaida administratora apstiprinājumu')).toBeInTheDocument()
    expect(screen.getByLabelText(/^Nosaukums, kā to redzēs/)).toHaveValue('Ulubele (jaunais)')
  })

  it('submits profile changes and reports that they await approval', async () => {
    const api = loggedIn(ACCOUNT, {
      'PUT /api/account/profile': (body) => ok({ ...ACCOUNT, pendingUpdate: { profile: body, submittedAt: '2026-11-25T08:00:00Z' } }),
    })
    renderWithProviders(<AccountPanel />, { auth: signedInAs(ME.email) })
    fireEvent.change(await screen.findByLabelText(/^Juridiskais nosaukums/), { target: { value: 'Biedrība "Ulubele" (jauns)' } })
    fireEvent.click(screen.getByRole('tab', { name: 'Atbalstītāji' }))
    expect(screen.getByRole('tab', { name: 'Atbalstītāji' })).toHaveAttribute('aria-selected', 'true')
    fireEvent.change(screen.getByLabelText(/^Nosaukums/), { target: { value: 'SIA Labākie' } })
    fireEvent.click(screen.getByRole('button', { name: 'Iesniegt izmaiņas' }))
    expect(await screen.findByText('Izmaiņas iesniegtas')).toBeInTheDocument()
    expect(screen.getByText('Izmaiņas gaida administratora apstiprinājumu')).toBeInTheDocument()
    const put = api.mock.calls.find(([, init]) => init?.method === 'PUT')
    expect(JSON.parse(String(put?.[1]?.body))).toMatchObject({
      organization: { legalName: 'Biedrība "Ulubele" (jauns)' },
      sponsors: [{ name: 'SIA Labākie', url: 'https://labie.lv' }],
    })
  })

  it('jumps to the tab with a problem and focuses it', async () => {
    const api = loggedIn()
    renderWithProviders(<AccountPanel />, { auth: signedInAs(ME.email) })
    fireEvent.click(await screen.findByRole('tab', { name: 'Atrašanās vieta' }))
    fireEvent.change(screen.getByLabelText(/^Pilsēta vai pagasts/), { target: { value: '' } })
    fireEvent.click(screen.getByRole('tab', { name: 'Organizācija' }))
    fireEvent.click(screen.getByRole('button', { name: 'Iesniegt izmaiņas' }))
    expect(await screen.findByText('Daži lauki jāizlabo')).toBeInTheDocument()
    expect(screen.getByRole('tab', { name: /Atrašanās vieta/ })).toHaveAttribute('aria-selected', 'true')
    await waitFor(() => expect(screen.getByLabelText(/^Pilsēta vai pagasts/)).toHaveFocus())
    expect(api.mock.calls.some(([, init]) => init?.method === 'PUT')).toBe(false)
  })

  it('moves between tabs with the arrow keys', async () => {
    loggedIn()
    renderWithProviders(<AccountPanel />, { auth: signedInAs(ME.email) })
    const first = await screen.findByRole('tab', { name: 'Organizācija' })
    fireEvent.keyDown(first, { key: 'ArrowLeft' })
    expect(screen.getByRole('tab', { name: 'Atbalstītāji' })).toHaveFocus()
    fireEvent.keyDown(screen.getByRole('tab', { name: 'Atbalstītāji' }), { key: 'Home' })
    expect(first).toHaveFocus()
    fireEvent.keyDown(first, { key: 'End' })
    fireEvent.keyDown(screen.getByRole('tab', { name: 'Atbalstītāji' }), { key: 'ArrowRight' })
    expect(first).toHaveAttribute('aria-selected', 'true')
  })

  it.each([
    [fail(500, 'server'), 'Izmaiņas nav saglabātas'],
    [fail(401, 'unauthorized'), 'Sesija ir beigusies'],
    [fail(400, 'validation', { 'organization.regNumber': 'invalid' }), 'Serveris nepieņēma dažus laukus'],
  ])('reports a failed save (%j)', async (reply, text) => {
    loggedIn(ACCOUNT, { 'PUT /api/account/profile': reply })
    renderWithProviders(<AccountPanel />, { auth: signedInAs(ME.email) })
    fireEvent.click(await screen.findByRole('button', { name: 'Iesniegt izmaiņas' }))
    expect(await screen.findByText(new RegExp(text))).toBeInTheDocument()
  })

  it('requests the subscriber list and shows when', async () => {
    const api = loggedIn(ACCOUNT, {
      'POST /api/account/list-request': ok({ id: 'r1', charityId: 'c1', charityName: 'x', status: 'open', createdAt: '2026-11-25T09:30:00Z' }),
    })
    renderWithProviders(<AccountPanel />, { auth: signedInAs(ME.email) })
    expect(await screen.findByText('Sarakstu vēl neesat pieprasījuši.')).toBeInTheDocument()
    fireEvent.change(screen.getByLabelText(/^Ziņa administratoram/), { target: { value: 'Paldies!' } })
    fireEvent.click(screen.getByRole('button', { name: 'Pieprasīt abonentu sarakstu' }))
    expect(await screen.findByText('Pieprasījums nosūtīts')).toBeInTheDocument()
    expect(screen.getByText(/^Pēdējais pieprasījums: .*2026/)).toBeInTheDocument()
    const post = api.mock.calls.find(([url]) => url === '/api/account/list-request')
    expect(JSON.parse(String(post?.[1]?.body))).toEqual({ message: 'Paldies!' })
  })

  it('reports a failed list request', async () => {
    loggedIn(ACCOUNT, { 'POST /api/account/list-request': fail(429, 'rate_limited') })
    renderWithProviders(<AccountPanel />, { auth: signedInAs(ME.email) })
    fireEvent.click(await screen.findByRole('button', { name: 'Pieprasīt abonentu sarakstu' }))
    expect(await screen.findByText('Pieprasījums nav nosūtīts.')).toBeInTheDocument()
  })

  it('retries the pledge list after a failure', async () => {
    let calls = 0
    loggedIn(ACCOUNT, { 'GET /api/account/pledges': () => (calls++ === 0 ? fail(500, 'server') : ok([])) })
    renderWithProviders(<AccountPanel />, { auth: signedInAs(ME.email) })
    const pledges = await screen.findByRole('region', { name: 'Ziedotāju atzīmes' })
    fireEvent.click(await within(pledges).findByRole('button', { name: 'Mēģināt vēlreiz' }))
    expect(await within(pledges).findByText(/Vēl neviens nav atzīmējis/)).toBeInTheDocument()
  })

  it('signs out through the sign-in, showing it is busy meanwhile', async () => {
    loggedIn()
    let finish: () => void = () => undefined
    const auth = signedInAs(ME.email, { signOut: vi.fn(() => new Promise<void>((resolve) => (finish = resolve))) })
    renderWithProviders(<AccountPanel />, { auth })
    fireEvent.click(await screen.findByRole('button', { name: 'Iziet' }))
    expect(await screen.findByRole('button', { name: /Iziet\.\.\./ })).toBeDisabled()
    expect(auth.signOut).toHaveBeenCalledOnce()
    finish()
    await waitFor(() => expect(screen.getByRole('button', { name: 'Iziet' })).toBeEnabled())
  })
})
