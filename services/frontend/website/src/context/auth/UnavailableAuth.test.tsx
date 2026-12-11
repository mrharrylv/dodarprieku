import { render, screen } from '@testing-library/react'
import { describe, it, expect } from 'vitest'

import { AuthProbe } from '@/test/AuthProbe'
import { UnavailableAuth } from './UnavailableAuth'
import '@/i18n'

describe('UnavailableAuth, a production build without a Clerk key', () => {
  it('is signed out, and says plainly that signing in is off', () => {
    render(<UnavailableAuth><AuthProbe /></UnavailableAuth>)
    expect(screen.getByRole('status', { name: 'status' })).toHaveTextContent('signedOut')
    expect(screen.getByText('Pieslēgšanās šobrīd nav pieejama')).toBeInTheDocument()
    expect(screen.queryByRole('textbox')).toBeNull()
  })
})
