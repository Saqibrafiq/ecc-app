import { screen, within } from '@testing-library/react'
import type { ReactNode } from 'react'
import { describe, expect, it, vi } from 'vitest'

import { renderWithIntl } from '@/shared/testing/render-with-intl'

import type { MySquad } from '../types'
import { MySquadView } from './my-squad-view'

vi.mock('@/i18n/navigation', () => ({
  Link: ({ href, children, ...props }: { href: string; children: ReactNode }) => (
    <a href={href} {...props}>
      {children}
    </a>
  ),
}))

const SQUAD: MySquad = {
  id: '3',
  name: 'BCV Regionalliga Bayern',
  season: '2027',
  teamName: 'ECC II',
  captainName: 'Abid Hussain',
  viceCaptainName: 'Danish Iqbal',
  isViceCaptainStandingIn: true,
  players: [
    { id: 1, name: 'Abid Hussain', role: 'captain', playingRole: 'batter', isSelf: false },
    { id: 2, name: 'Danish Iqbal', role: 'vice-captain', playingRole: 'bowler', isSelf: false },
    { id: 3, name: 'Faisal Khan', role: null, playingRole: 'batter', isSelf: true },
    { id: 4, name: 'Hamza Tariq', role: null, playingRole: null, isSelf: false },
  ],
}

describe('MySquadView', () => {
  it('names the squad, its team, leaders and roles, and numbers every player in order', () => {
    renderWithIntl(<MySquadView squad={SQUAD} isPreview={false} />)

    expect(
      screen.getByRole('heading', { level: 1, name: 'BCV Regionalliga Bayern' }),
    ).toBeInTheDocument()
    expect(screen.getByText('My squad · 2027')).toBeInTheDocument()
    expect(screen.getByText('ECC II')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Profile' })).toHaveAttribute('href', '/profile')

    const roles = within(screen.getByRole('list', { name: 'Roles in the squad' }))
    expect(roles.getAllByRole('listitem').map((chip) => chip.textContent)).toEqual([
      '2 batters',
      '1 bowler',
    ])

    const list = screen.getByRole('region', { name: '4 players' })
    const players = within(within(list).getByRole('list')).getAllByRole('listitem')
    expect(players.map((row) => row.textContent)).toEqual([
      '1Abid HussainC',
      '2Danish Iqbalstands inVC',
      '3Faisal KhanYou',
      '4Hamza Tariq',
    ])
    // Every recorded playing role is named; Hamza's is not recorded.
    expect(within(list).getAllByRole('img', { name: 'Batter' })).toHaveLength(2)
    expect(within(list).getByRole('img', { name: 'Bowler' })).toBeInTheDocument()
    // The badges spell out what C and VC stand for.
    expect(screen.getByTitle('Captain')).toHaveTextContent('C')
    expect(screen.getByTitle('Vice-captain')).toHaveTextContent('VC')
  })

  it('says so before the Board puts the member in a squad', () => {
    renderWithIntl(<MySquadView squad={null} isPreview />)

    expect(screen.getByRole('heading', { level: 1, name: 'My squad' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { level: 2, name: 'No squad yet' })).toBeInTheDocument()
    expect(screen.getByText('Preview with sample data')).toBeInTheDocument()
    expect(screen.queryByRole('list')).not.toBeInTheDocument()
  })
})
