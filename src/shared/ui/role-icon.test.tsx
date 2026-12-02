import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'

import { PLAYING_ROLES, RoleIcon } from './role-icon'

describe('RoleIcon', () => {
  it.each(PLAYING_ROLES)('draws the %s role and reads out its label', (role) => {
    render(<RoleIcon kind={role} label={`label-${role}`} />)

    const icon = screen.getByRole('img', { name: `label-${role}` })
    expect(icon.tagName.toLowerCase()).toBe('svg')
    expect(icon).toHaveClass('size-5')
  })

  it('draws each role differently', () => {
    const drawings = PLAYING_ROLES.map((role) => {
      const { container, unmount } = render(<RoleIcon kind={role} label={role} />)
      const markup = container.innerHTML.replace(/aria-label="[^"]*"/, '')
      unmount()
      return markup
    })

    expect(new Set(drawings).size).toBe(PLAYING_ROLES.length)
  })

  it('takes a size from the caller', () => {
    render(<RoleIcon kind="bowler" label="Bowler" className="size-8" />)

    expect(screen.getByRole('img', { name: 'Bowler' })).toHaveClass('size-8')
  })
})
