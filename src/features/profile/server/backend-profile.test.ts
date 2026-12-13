import { beforeEach, describe, expect, it, vi } from 'vitest'

import type { Member } from '@/features/auth'
import type { SeasonSquad } from '@/features/week'

type Call = { path: string; auth: unknown }
type Mocks = { squads: SeasonSquad[]; nextSquads: SeasonSquad[]; seasons: string[][] }

const request = vi.hoisted(() => vi.fn())
const mocks = vi.hoisted<Mocks>(() => ({ squads: [], nextSquads: [], seasons: [] }))

vi.mock('server-only', () => ({}))
vi.mock('@/shared/backend/client', () => ({ backendRequest: request }))
vi.mock('@/shared/lib/clock', () => ({ getNow: () => new Date('2027-03-10T12:00:00Z') }))
vi.mock('@/features/week', async () => ({
  ...(await vi.importActual<typeof Week>('@/features/week')),
  getSquadsOfSeasons: (_auth: unknown, seasons: string[]) => {
    mocks.seasons.push(seasons)
    return Promise.resolve([mocks.squads, mocks.nextSquads])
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

const NAMES: Record<number, string> = {
  7: 'Jimmy Joshi',
  8: 'Bilal Mir',
  9: 'Anand Hegde',
  114: 'Ali Shaan',
  120: 'Abid Hussain',
}

/** Playing roles as the website records them; Abid has none yet. */
const ROLES: Record<number, string> = { 7: 'batter', 9: 'wicketkeeper', 114: 'all-rounder' }

const seasonSquad = (id: string, name: string, overrides: Partial<SeasonSquad> = {}) => ({
  squad: { id, name },
  team: { id: '1', name: 'ECC I' },
  playerIds: [],
  captainId: null,
  viceCaptainId: null,
  isViceCaptainStandingIn: false,
  ...overrides,
})

/** The backend: one player by id, or the players a list query names. */
function backend({ path }: Call) {
  const [collection = '', query = ''] = path.split('?')
  if (collection !== '/players') return Promise.resolve({ id: 114, name: 'Ali Shaan' })
  const ids = new URLSearchParams(query).get('where[id][in]')?.split(',').map(Number) ?? []
  const docs = ids.flatMap((id) =>
    NAMES[id] ? [{ id, name: NAMES[id], playingRole: ROLES[id] ?? null }] : [],
  )
  return Promise.resolve({ docs })
}

const playerReads = () =>
  (request.mock.calls as [Call][]).filter(([call]) => call.path.startsWith('/players?'))

beforeEach(() => {
  request.mockReset()
  request.mockImplementation(backend)
  mocks.seasons = []
  mocks.nextSquads = []
  // Ali plays in the league squad, which Jimmy captains, and captains the T20 squad.
  mocks.squads = [
    seasonSquad('3', 'BCV Regionalliga Bayern', {
      playerIds: [114, 7, 120, 9],
      captainId: 7,
      viceCaptainId: 9,
      isViceCaptainStandingIn: true,
    }),
    seasonSquad('1', 'BCV T20 Regionalliga Bayern', { playerIds: [8], captainId: 114 }),
  ]
})

describe('getBackendProfile', () => {
  it("shows the member's squad this season with its players, captain first", async () => {
    await expect(getBackendProfile(MEMBER, 'jwt')).resolves.toEqual({
      name: 'Ali Shaan',
      email: 'ali@example.com',
      role: 'captain',
      squads: [
        {
          id: '3',
          name: 'BCV Regionalliga Bayern',
          season: '2027',
          teamName: 'ECC I',
          captainName: 'Jimmy Joshi',
          viceCaptainName: 'Anand Hegde',
          isViceCaptainStandingIn: true,
          players: [
            { id: 7, name: 'Jimmy Joshi', role: 'captain', playingRole: 'batter', isSelf: false },
            {
              id: 9,
              name: 'Anand Hegde',
              role: 'vice-captain',
              playingRole: 'wicketkeeper',
              isSelf: false,
            },
            { id: 120, name: 'Abid Hussain', role: null, playingRole: null, isSelf: false },
            { id: 114, name: 'Ali Shaan', role: null, playingRole: 'all-rounder', isSelf: true },
          ],
        },
      ],
      captainOfName: 'BCV T20 Regionalliga Bayern',
      playerName: 'Ali Shaan',
    })
    expect(mocks.seasons).toEqual([['2027', '2028']])
    expect(request).toHaveBeenCalledWith(
      expect.objectContaining({
        path: '/players/114?depth=0',
        auth: { as: 'member', token: 'jwt' },
      }),
    )
    expect(playerReads()).toHaveLength(1)
  })

  it("shows next season's squad once the Board puts the member in one", async () => {
    mocks.nextSquads = [
      seasonSquad('5', 'DCB-Bundesliga Südost', { playerIds: [114, 404], captainId: 404 }),
    ]

    const {
      squads: [squad],
    } = await getBackendProfile(MEMBER, 'jwt')

    expect(squad).toMatchObject({ name: 'DCB-Bundesliga Südost', season: '2028' })
    // A player the member may not read is left out, and an unknown captain goes unnamed.
    expect(squad?.players).toEqual([
      { id: 114, name: 'Ali Shaan', role: null, playingRole: 'all-rounder', isSelf: true },
    ])
    expect(squad?.captainName).toBeNull()
  })

  it("shows both of a member's squads: a 50-over and a T20 one", async () => {
    mocks.squads = [
      seasonSquad('3', 'BCV Regionalliga Bayern', { playerIds: [114] }),
      seasonSquad('4', 'BCV T20 1. Verbandsliga', { playerIds: [114, 7] }),
    ]

    const { squads } = await getBackendProfile(MEMBER, 'jwt')

    expect(squads.map((squad) => [squad.id, squad.name, squad.players.length])).toEqual([
      ['3', 'BCV Regionalliga Bayern', 1],
      ['4', 'BCV T20 1. Verbandsliga', 2],
    ])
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

  it('falls back to the player name, and shows no squad before the Board picks one', async () => {
    request.mockResolvedValue({ id: 114, name: 'Ali S.' })
    mocks.squads = []

    await expect(
      getBackendProfile({ ...MEMBER, name: null, role: 'player' }, 'jwt'),
    ).resolves.toMatchObject({ name: 'Ali S.', squads: [], captainOfName: null })
    expect(playerReads()).toEqual([])
  })

  it('shows an unlinked account by its email, without reading a player', async () => {
    await expect(
      getBackendProfile({ ...MEMBER, name: null, playerId: null, role: 'admin' }, 'jwt'),
    ).resolves.toMatchObject({
      name: 'ali@example.com',
      playerName: null,
      squads: [],
      captainOfName: null,
    })
    // The website lets an account without a player read no squads: asking would be refused.
    expect(request).not.toHaveBeenCalled()
    expect(mocks.seasons).toEqual([])
  })
})
