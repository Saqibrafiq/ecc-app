import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'

import { PageMain } from './page-main'

describe('PageMain', () => {
  it('is the main landmark, clear of the bottom navigation and the home indicator', () => {
    render(<PageMain>Week</PageMain>)

    expect(screen.getByRole('main')).toHaveClass(
      'pb-[calc(6rem+max(0.75rem,env(safe-area-inset-bottom)))]',
    )
  })

  it('needs no room for navigation on a task screen', () => {
    render(<PageMain hasNav={false}>Check-in</PageMain>)

    expect(screen.getByRole('main')).toHaveClass('pb-0')
  })
})
