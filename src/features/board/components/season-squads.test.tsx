import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'

import { renderWithIntl } from '@/shared/testing/render-with-intl'

import { getSampleSeasonSquads } from '../server/sample-season-squads'
import type { SaveSeasonSquad, SeasonSquadEntry } from '../types'
import { BoardAccessState } from './board-access-state'
import { SeasonSquadEditor } from './season-squad-editor'
import { SeasonSquadsView } from './season-squads-view'

const refresh = vi.hoisted(() => vi.fn())

vi.mock('@/i18n/navigation', () => ({
  Link: ({ href, children, ...props }: { href: string; children: React.ReactNode }) => (
    <a href={href} {...props}>
      {children}
    </a>
  ),
  useRouter: () => ({ refresh }),
}))

const OVERVIEW = getSampleSeasonSquads()

function squadOf(competitionId: number): SeasonSquadEntry {
  const squad = OVERVIEW.squads.find((entry) => entry.competitionId === competitionId)
  if (!squad) throw new Error(`no sample squad ${String(competitionId)}`)
  return squad
}

describe('SeasonSquadsView', () => {
  it('shows each squad with its team and leaders, and what it still lacks', async () => {
    renderWithIntl(<SeasonSquadsView overview={OVERVIEW} isPreview />)

    expect(screen.getByRole('heading', { level: 1, name: 'Season squads' })).toBeInTheDocument()
    const cards = screen
      .getAllByRole('listitem')
      .filter((item) => item.closest('ul')?.parentElement)
    const league = cards.find((card) => within(card).queryByText('DCB-Bundesliga Südost'))
    if (!league) throw new Error('expected the Bundesliga card')
    await waitFor(() => {
      expect(within(league).getByText('Ali Shan')).toBeVisible()
    })
    expect(within(league).getByText('ECC I')).toBeVisible()
    expect(within(league).getByRole('link', { name: 'Edit squad' })).toHaveAttribute(
      'href',
      '/board/season-squads/2',
    )
    expect(screen.getByText('No captain yet')).toBeVisible()
    expect(screen.getByText('Stands in')).toBeVisible()
    expect(screen.getByRole('link', { name: 'Create squad' })).toHaveAttribute(
      'href',
      '/board/season-squads/4',
    )
    expect(screen.getByText('6 players are in no squad yet.')).toBeVisible()
  })

  it('says when the season has no competitions yet', () => {
    renderWithIntl(<SeasonSquadsView overview={{ ...OVERVIEW, squads: [] }} isPreview={false} />)

    expect(screen.getByRole('heading', { name: 'No competitions yet' })).toBeInTheDocument()
  })
})

describe('SeasonSquadEditor', () => {
  it('builds a new squad: team, players from the unplaced, captain, then saves it', async () => {
    const user = userEvent.setup()
    const save = vi.fn<SaveSeasonSquad>().mockResolvedValue({ status: 'saved' })
    renderWithIntl(
      <SeasonSquadEditor overview={OVERVIEW} squad={squadOf(4)} isPreview={false} save={save} />,
    )

    expect(screen.getByRole('alert')).toHaveTextContent('Choose the team.')
    expect(screen.getByRole('button', { name: 'Create squad' })).toBeDisabled()
    await user.click(screen.getByRole('radio', { name: 'ECC II' }))

    await user.click(screen.getByRole('button', { name: 'Add' }))
    const sheet = await screen.findByRole('dialog', { name: 'Add players' })
    // A player of the other T20 squad cannot be added; one of a 50-over squad can (R-9).
    expect(within(sheet).getByRole('button', { name: /Karthik Rao/ })).toBeDisabled()
    expect(within(sheet).getAllByText('In BCV T20 Regionalliga Bayern')).toHaveLength(3)
    expect(within(sheet).getByRole('button', { name: /Ali Shan/ })).toBeEnabled()
    expect(within(sheet).queryByText('In DCB-Bundesliga Südost')).not.toBeInTheDocument()
    await user.type(within(sheet).getByRole('searchbox'), 'jimmy')
    await user.click(within(sheet).getByRole('button', { name: /Jimmy Joshi/ }))
    await user.keyboard('{Escape}')

    await user.click(screen.getByRole('button', { name: 'Jimmy Joshi as captain' }))
    expect(screen.getByRole('button', { name: 'Jimmy Joshi as captain' })).toHaveAttribute(
      'aria-pressed',
      'true',
    )
    await user.click(screen.getByRole('button', { name: 'Create squad' }))

    expect(save).toHaveBeenCalledWith({
      competitionId: 4,
      teamId: 14,
      playerIds: [109],
      captainId: 109,
      viceCaptainId: null,
      isViceCaptainStandingIn: false,
    })
    expect(await screen.findByRole('status')).toHaveTextContent('Squad saved.')
    expect(refresh).toHaveBeenCalled()
    // Saved and unchanged: nothing to save until the next change.
    expect(await screen.findByRole('button', { name: 'Save squad' })).toBeDisabled()
  })

  it('lets the vice-captain stand in only while there is one, and drops roles with the player', async () => {
    const user = userEvent.setup()
    renderWithIntl(<SeasonSquadEditor overview={OVERVIEW} squad={squadOf(3)} isPreview />)

    const standIn = screen.getByRole('switch', { name: 'Vice-captain stands in' })
    expect(standIn).toHaveAttribute('aria-checked', 'true')
    await user.click(screen.getByRole('button', { name: 'Remove Danish Iqbal' }))

    expect(standIn).toHaveAttribute('aria-checked', 'false')
    expect(standIn).toBeDisabled()
    expect(screen.getByText('Choose a vice-captain first.')).toBeVisible()
  })

  it('removes a squad the Board empties, back to not created', async () => {
    const user = userEvent.setup()
    const save = vi.fn<SaveSeasonSquad>().mockResolvedValue({ status: 'removed' })
    renderWithIntl(
      <SeasonSquadEditor overview={OVERVIEW} squad={squadOf(3)} isPreview={false} save={save} />,
    )

    for (const name of ['Abid Hussain', 'Danish Iqbal', 'Faisal Khan', 'Hamza Tariq']) {
      await user.click(screen.getByRole('button', { name: `Remove ${name}` }))
    }
    expect(screen.getByText(/removing it puts the competition back to not created/)).toBeVisible()
    await user.click(screen.getByRole('button', { name: 'Remove squad' }))

    expect(save).toHaveBeenCalledWith(expect.objectContaining({ competitionId: 3, playerIds: [] }))
    expect(await screen.findByRole('status')).toHaveTextContent('Squad removed.')
    // Back to a squad to create, which needs a player first (once the save has settled).
    expect(await screen.findByRole('button', { name: 'Create squad' })).toBeDisabled()
  })

  it("shows the website's reason when it refuses the squad", async () => {
    const user = userEvent.setup()
    const save = vi
      .fn<SaveSeasonSquad>()
      .mockResolvedValue({ status: 'refused', reason: 'Ali Shan is already in another squad.' })
    renderWithIntl(
      <SeasonSquadEditor overview={OVERVIEW} squad={squadOf(1)} isPreview={false} save={save} />,
    )

    await user.click(screen.getByRole('button', { name: 'Karthik Rao as captain' }))
    await user.click(screen.getByRole('button', { name: 'Save squad' }))

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Not saved: Ali Shan is already in another squad.',
    )
  })

  it('reports a failed save without a reason', async () => {
    const user = userEvent.setup()
    const save = vi.fn<SaveSeasonSquad>().mockResolvedValue({ status: 'error' })
    renderWithIntl(
      <SeasonSquadEditor overview={OVERVIEW} squad={squadOf(2)} isPreview={false} save={save} />,
    )

    await user.click(screen.getByRole('button', { name: 'Omar Farooq as vice-captain' }))
    await user.click(screen.getByRole('button', { name: 'Save squad' }))

    expect(await screen.findByRole('alert')).toHaveTextContent('Saving failed. Please try again.')
  })
})

describe('BoardAccessState', () => {
  it('leads back to the season squads from an unknown competition', () => {
    renderWithIntl(<BoardAccessState kind="competition-not-found" />)

    expect(screen.getByRole('heading', { level: 1, name: 'Not found' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Back to the season squads' })).toHaveAttribute(
      'href',
      '/board/season-squads',
    )
  })
})
