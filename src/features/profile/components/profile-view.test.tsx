import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { ReactNode } from 'react'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { renderWithIntl } from '@/shared/testing/render-with-intl'

import type { MySquad, Profile } from '../types'
import { ProfileView } from './profile-view'

const router = vi.hoisted(() => ({ replace: vi.fn() }))
const calls = vi.hoisted(() => [] as string[])

vi.mock('@/features/auth', () => ({
  signOutAction: vi.fn(() => {
    calls.push('signOut')
    return Promise.resolve()
  }),
}))
vi.mock('@/shared/lib/push-device', () => ({
  unsubscribeDevice: vi.fn(() => {
    calls.push('unsubscribe')
    return Promise.reject(new Error('push service unreachable'))
  }),
}))
vi.mock('@/i18n/navigation', () => ({
  usePathname: () => '/profile',
  useRouter: () => router,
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
  teamName: 'ECC I',
  captainName: 'Saqib Rafiq',
  viceCaptainName: 'Anand Hegde',
  isViceCaptainStandingIn: true,
  players: [
    { id: 1, name: 'Saqib Rafiq', role: 'captain', playingRole: 'all-rounder', isSelf: true },
    { id: 2, name: 'Anand Hegde', role: 'vice-captain', playingRole: 'batter', isSelf: false },
  ],
}

const PROFILE: Profile = {
  name: 'Saqib Rafiq',
  email: 'saqib@example.com',
  role: 'captain',
  squads: [SQUAD],
  captainOfName: 'BCV Regionalliga Bayern',
  playerName: 'Saqib Rafiq',
}

function render(profile: Partial<Profile> = {}, isPreview = false) {
  return renderWithIntl(
    <ProfileView
      result={{ kind: 'profile', profile: { ...PROFILE, ...profile }, isPreview }}
      notifications={<p>Notifications setting</p>}
    />,
  )
}

beforeEach(() => {
  router.replace.mockClear()
  calls.length = 0
})

describe('ProfileView', () => {
  it('shows who the member is, with their role', () => {
    render()

    expect(screen.getByRole('heading', { level: 1, name: 'Your profile' })).toBeInTheDocument()
    const card = screen.getByRole('region', { name: 'Member' })
    expect(within(card).getByText('Saqib Rafiq')).toBeInTheDocument()
    expect(within(card).getByText('Captain of BCV Regionalliga Bayern')).toBeInTheDocument()
    expect(within(card).getByText('Player record: Saqib Rafiq')).toBeInTheDocument()
    expect(screen.getByText('saqib@example.com')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Sign out' })).toBeInTheDocument()
    const notifications = screen.getByRole('region', { name: 'Notifications' })
    expect(within(notifications).getByText('Notifications setting')).toBeInTheDocument()
  })

  it.each<[Partial<Profile>, string]>([
    [{ role: 'admin', captainOfName: null }, 'Board'],
    [{ role: 'player', captainOfName: null }, 'Player'],
    // The account's old captain role: without a squad to lead, a player like any other.
    [{ role: 'captain', captainOfName: null, squads: [] }, 'Player'],
  ])('names the role %#', (profile, role) => {
    render(profile)

    expect(screen.getByText(role)).toBeInTheDocument()
  })

  it('links to the season squad, with who leads it', () => {
    render()

    const squad = within(screen.getByRole('region', { name: 'My squad' }))
    expect(squad.getByRole('link', { name: /BCV Regionalliga Bayern/ })).toHaveAttribute(
      'href',
      '/profile/squad?squad=3',
    )
    expect(squad.getByText('Season 2027')).toBeInTheDocument()
    expect(squad.getByText('2 players')).toBeInTheDocument()
    expect(squad.getByText('stands in')).toBeInTheDocument()
  })

  it("links to each of a member's squads under one heading", () => {
    render({ squads: [SQUAD, { ...SQUAD, id: '4', name: 'BCV T20 1. Verbandsliga' }] })

    const squads = within(screen.getByRole('region', { name: 'My squads' }))
    expect(squads.getByRole('link', { name: /BCV T20 1. Verbandsliga/ })).toHaveAttribute(
      'href',
      '/profile/squad?squad=4',
    )
    expect(squads.getAllByRole('link')).toHaveLength(2)
  })

  it('says when the Board has not put the member in a squad yet', () => {
    render({ squads: [] })

    const squad = within(screen.getByRole('region', { name: 'My squad' }))
    expect(squad.queryByRole('link')).not.toBeInTheDocument()
    expect(squad.getByText(/The Board puts every player in a squad/)).toBeInTheDocument()
  })

  it('tells a member whose account is not linked yet', () => {
    render({ playerName: null, squads: [] })

    expect(screen.getByText('Not linked to a player yet: ask the Board.')).toBeInTheDocument()
    expect(screen.queryByRole('region', { name: 'My squad' })).not.toBeInTheDocument()
  })

  it('switches the language, keeping the page', async () => {
    render()
    const language = within(screen.getByRole('group', { name: 'Language' }))
    expect(language.getByRole('button', { name: 'English' })).toHaveAttribute(
      'aria-pressed',
      'true',
    )

    await userEvent.click(language.getByRole('button', { name: 'English' }))
    expect(router.replace).not.toHaveBeenCalled()

    await userEvent.click(language.getByRole('button', { name: 'Deutsch' }))
    expect(router.replace).toHaveBeenCalledWith('/profile', { locale: 'de' })
  })

  it("ends this device's notifications before signing out, even if that fails", async () => {
    render()

    await userEvent.click(screen.getByRole('button', { name: 'Sign out' }))

    await vi.waitFor(() => {
      expect(calls).toEqual(['unsubscribe', 'signOut'])
    })
  })

  it('has no sign out in the preview', () => {
    render({}, true)

    expect(screen.getByText('Preview with sample data')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Sign out' })).not.toBeInTheDocument()
  })
})
