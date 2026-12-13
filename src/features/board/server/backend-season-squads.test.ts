import { beforeEach, describe, expect, it, vi } from 'vitest'

const request = vi.hoisted(() => vi.fn())

vi.mock('server-only', () => ({}))
vi.mock('@/shared/backend/client', () => ({ backendRequest: request }))

const { getSeasonSquadsOverview } = await import('./backend-season-squads')

const ADMIN = { token: 'jwt', squadIds: [], teamIds: [], isAdmin: true }
// Wednesday 2 December 2026: the Board prepares the 2027 squads.
const NOW = new Date('2026-12-02T10:00:00Z')

type Call = { path: string; schema: { parse: (v: unknown) => unknown } }

function backend(competitions: object[]) {
  request.mockImplementation(({ path, schema }: Call) => {
    const respond = (docs: unknown[]) => Promise.resolve(schema.parse({ docs }))
    if (path.startsWith('/competitions')) return respond(competitions)
    if (path.startsWith('/teams')) {
      return respond([
        { id: 14, shortName: 'ECC-II' },
        { id: 1, shortName: 'ECC-I' },
      ])
    }
    if (path.startsWith('/players')) {
      return respond([
        { id: 113, name: 'Abid' },
        { id: 114, name: 'Ali Shan' },
      ])
    }
    if (path.startsWith('/season-squads')) {
      return respond([
        {
          id: 9,
          competition: 12,
          team: 1,
          players: [114],
          captain: 114,
          viceCaptain: null,
          isViceCaptainStandingIn: false,
        },
      ])
    }
    throw new Error(`unexpected ${path}`)
  })
}

const queryOf = (prefix: string) => {
  const call = request.mock.calls
    .map(([options]) => options as Call)
    .find((options) => {
      return options.path.startsWith(prefix)
    })
  return new URLSearchParams(call?.path.split('?')[1])
}

beforeEach(() => {
  request.mockReset()
})

describe('getSeasonSquadsOverview', () => {
  it('plans next season once it exists: its competitions, each with its squad or an empty one', async () => {
    backend([
      { id: 3, name: 'BCV Regionalliga Bayern', season: '2026', maxOvers: 50 },
      { id: 12, name: 'DCB-Bundesliga Südost', season: '2027', maxOvers: 50 },
      { id: 11, name: 'BCV T20 Regionalliga Bayern', season: '2027', maxOvers: 20 },
    ])

    const overview = await getSeasonSquadsOverview(ADMIN, NOW)

    expect(overview.season).toBe('2027')
    expect(overview.teams).toEqual([
      { id: 1, name: 'ECC I' },
      { id: 14, name: 'ECC II' },
    ])
    expect(overview.players).toHaveLength(2)
    expect(overview.squads).toEqual([
      {
        competitionId: 12,
        competitionName: 'DCB-Bundesliga Südost',
        format: 'one-day',
        isCreated: true,
        teamId: 1,
        playerIds: [114],
        captainId: 114,
        viceCaptainId: null,
        isViceCaptainStandingIn: false,
      },
      {
        competitionId: 11,
        competitionName: 'BCV T20 Regionalliga Bayern',
        format: 't20',
        isCreated: false,
        teamId: null,
        playerIds: [],
        captainId: null,
        viceCaptainId: null,
        isViceCaptainStandingIn: false,
      },
    ])
    expect(queryOf('/competitions').get('where[season][in]')).toBe('2026,2027')
    expect(queryOf('/season-squads').get('where[competition][in]')).toBe('12,11')
  })

  it('shows a stored squad without players as not created, keeping its team', async () => {
    backend([{ id: 12, name: 'DCB-Bundesliga Südost', season: '2027', maxOvers: 50 }])
    request.mockImplementation(({ path, schema }: Call) => {
      const respond = (docs: unknown[]) => Promise.resolve(schema.parse({ docs }))
      if (path.startsWith('/competitions')) {
        return respond([{ id: 12, name: 'DCB-Bundesliga Südost', season: '2027', maxOvers: 50 }])
      }
      if (path.startsWith('/season-squads')) {
        return respond([{ id: 9, competition: 12, team: 1, players: [], captain: null }])
      }
      return respond([])
    })

    const { squads } = await getSeasonSquadsOverview(ADMIN, NOW)

    expect(squads).toEqual([
      expect.objectContaining({ isCreated: false, teamId: 1, playerIds: [] }),
    ])
  })

  it('stays on this season before the next one has competitions, and reads no squads for none', async () => {
    backend([])

    const overview = await getSeasonSquadsOverview(ADMIN, NOW)

    expect(overview).toMatchObject({ season: '2026', squads: [] })
    expect(
      request.mock.calls.some(([options]) => (options as Call).path.startsWith('/season-squads')),
    ).toBe(false)
  })
})
