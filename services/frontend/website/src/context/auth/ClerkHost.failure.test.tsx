import { render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { describe, it, expect, vi } from 'vitest'

import { AuthProbe } from '@/test/AuthProbe'
import '@/i18n'

vi.mock('./ClerkRoot', () => {
  throw new Error('chunk failed to load')
})

const { ClerkHost } = await import('./ClerkHost')

describe('ClerkHost, when Clerk cannot be loaded', () => {
  it('says sign-in is unavailable rather than load for ever', async () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => undefined)
    render(
      <MemoryRouter>
        <ClerkHost publishableKey="pk_test_abc">
          <AuthProbe />
        </ClerkHost>
      </MemoryRouter>,
    )
    expect(await screen.findByText('Pieslēgšanās šobrīd nav pieejama')).toBeInTheDocument()
    await waitFor(() => expect(error).toHaveBeenCalled())
  })
})
