import { beforeEach, describe, expect, it, vi } from 'vitest'

import type { Member } from '@/features/auth'
import type { SeasonSquad } from '@/features/week'

type Mocks = { squads: SeasonSquad[]; seasons: string[] }

const request = vi.hoisted(() => vi.fn())
const mocks = vi.hoisted<Mocks>(() => ({ squads: [], seasons: [] }))

vi.mock('server-only', () => ({}))
vi.mock('@/shared/backend/client', () => ({ backendRequest: request }))
vi.mock('@/shared/lib/clock', () => ({ getNow: () => new Date('2027-03-10T12:00:00Z') }))
vi.mock('@/features/week', async () => ({
  ...(await vi.importActual<typeof Week>('@/features/week')),
  getSeasonSquads: (_auth: unknown, season: string) => {
    mocks.seasons.push(season)
    return Promise.resolve(mocks.squads)
  },
}))

import type * as Week from '@/features/week'

const { getBackendProfile } = await import('./backend-profile')

const MEMBER: Member = {
  id: 27,
  email: 'ali@example.com',
  name: 'Ali Shaan',
  role: 'captain',
  playerId: 114,
}

const seasonSquad = (id: string, name: string, overrides: Partial<SeasonSquad> = {}) => ({
  squad: { id, name },
  team: { id: '1', name: 'ECC I' },
  playerIds: [],
  captainId: null,
  viceCaptainId: null,
  isViceCaptainStandingIn: false,
  ...overrides,
})

beforeEach(() => {
  request.mockReset()
  request.mockResolvedValue({ name: 'Ali Shaan' })
  mocks.seasons = []
  // Ali plays in the league squad and captains the T20 squad.
  mocks.squads = [
    seasonSquad('3', 'BCV Regionalliga Bayern', { playerIds: [114, 7] }),
    seasonSquad('1', 'BCV T20 Regionalliga Bayern', { playerIds: [8], captainId: 114 }),
  ]
})

describe('getBackendProfile', () => {
  it("names the member's squad this season, the squads they lead and their player record", async () => {
    await expect(getBackendProfile(MEMBER, 'jwt')).resolves.toEqual({
      name: 'Ali Shaan',
      email: 'ali@example.com',
      role: 'captain',
      squadName: 'BCV Regionalliga Bayern',
      captainOfName: 'BCV T20 Regionalliga Bayern',
      playerName: 'Ali Shaan',
    })
    expect(mocks.seasons).toEqual(['2027'])
    expect(request).toHaveBeenCalledWith(
      expect.objectContaining({
        path: '/players/114?depth=0',
        auth: { as: 'member', token: 'jwt' },
      }),
    )
  })

  it('names every squad a member leads, also as a vice-captain standing in', async () => {
    mocks.squads = [
      seasonSquad('3', 'BCV Regionalliga Bayern', { captainId: 114 }),
      seasonSquad('1', 'BCV T20 Regionalliga Bayern', {
        viceCaptainId: 114,
        isViceCaptainStandingIn: true,
      }),
      seasonSquad('4', 'BCV T20 1. Verbandsliga', { viceCaptainId: 114 }),
    ]

    await expect(getBackendProfile(MEMBER, 'jwt')).resolves.toMatchObject({
      captainOfName: 'BCV Regionalliga Bayern · BCV T20 Regionalliga Bayern',
    })
  })

  it('falls back to the player name, and names no squad before the Board picks one', async () => {
    request.mockResolvedValue({ name: 'Ali S.' })
    mocks.squads = []

    await expect(
      getBackendProfile({ ...MEMBER, name: null, role: 'player' }, 'jwt'),
    ).resolves.toMatchObject({ name: 'Ali S.', squadName: null, captainOfName: null })
  })

  it('shows an unlinked account by its email, without reading a player', async () => {
    await expect(
      getBackendProfile({ ...MEMBER, name: null, playerId: null, role: 'admin' }, 'jwt'),
    ).resolves.toMatchObject({
      name: 'ali@example.com',
      playerName: null,
      squadName: null,
      captainOfName: null,
    })
    // The website lets an account without a player read no squads: asking would be refused.
    expect(request).not.toHaveBeenCalled()
    expect(mocks.seasons).toEqual([])
  })
})
