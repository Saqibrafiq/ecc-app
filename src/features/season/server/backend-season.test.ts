import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { z } from 'zod'

const request = vi.hoisted(() => vi.fn<(call: Call) => Promise<unknown>>())

vi.mock('server-only', () => ({}))
vi.mock('@/shared/backend/client', () => ({ backendRequest: request }))

const { getBackendSeason } = await import('./backend-season')

// Monday 9 November 2026, 10:00 in Erlangen.
const NOW = new Date('2026-11-09T09:00:00Z')

const team = (id: number, shortName: string, isClubTeam: boolean) => ({
  id,
  name: shortName,
  shortName,
  isClubTeam,
})
const fixture = (id: number, date: string, extra: object = {}) => ({
  id,
  date: `${date}T12:00:00.000Z`,
  startTime: '11:00',
  team1: team(2, 'NCC-I', false),
  team2: team(1, 'ECC-I', true),
  ground: { name: 'Nürnberg', clubCode: 'NCC' },
  competition: { id: 3, name: 'BCV Regionalliga Bayern', maxOvers: 50 },
  status: 'scheduled',
  ...extra,
})
const FIXTURES = [
  fixture(1, '2026-09-06', {
    status: 'completed',
    matchResult: { kind: 'win', winnerTeamId: 1, margin: { unit: 'runs', value: 9 }, isDls: false },
  }),
  fixture(60, '2026-11-14'),
  fixture(61, '2026-11-15', {
    team1: team(14, 'ECC-II', true),
    team2: team(3, 'TSVGC', false),
    competition: { id: 4, name: 'BCV T20 1. Verbandsliga', maxOvers: 20 },
  }),
  fixture(70, '2026-11-15', { team1: team(2, 'NCC-I', false), team2: team(3, 'TSVGC', false) }),
]
/** The member (player 52) plays in ECC II's T20 squad this season (ADR-0008). */
const SEASON_SQUADS = [
  {
    competition: { id: 4, name: 'BCV T20 1. Verbandsliga', season: '2026' },
    team: { id: 14, shortName: 'ECC-II' },
    players: [52],
  },
  {
    competition: { id: 3, name: 'BCV Regionalliga Bayern', season: '2026' },
    team: { id: 1, shortName: 'ECC-I' },
    players: [7],
  },
]

const respondWith =
  (seasonSquads: unknown[]) =>
  ({ path, schema }: Call) =>
    Promise.resolve(
      schema.parse({ docs: path.startsWith('/season-squads') ? seasonSquads : FIXTURES }),
    )

type Call = { path: string; auth: unknown; schema: z.ZodType }
const paths = () => request.mock.calls.map(([call]) => call)

beforeEach(() => {
  request.mockReset()
  request.mockImplementation(respondWith(SEASON_SQUADS))
})

describe('getBackendSeason', () => {
  it("reads the year's fixtures as the member and builds the season", async () => {
    const season = await getBackendSeason({ token: 'jwt', playerId: 52 }, NOW)

    const fixturesCall = paths().find((call) => call.path.startsWith('/fixtures'))
    const query = new URLSearchParams(fixturesCall?.path.split('?')[1])
    expect(query.get('where[date][greater_than_equal]')).toBe('2026-01-01T00:00:00.000Z')
    expect(query.get('where[date][less_than]')).toBe('2027-01-01T00:00:00.000Z')
    expect(fixturesCall?.auth).toEqual({ as: 'member', token: 'jwt' })

    expect(season.year).toBe(2026)
    expect(season.nextDate).toBe('2026-11-14')
    expect(season.months.map((month) => month.month)).toEqual(['2026-09-01', '2026-11-01'])
    expect(season.records).toEqual([
      {
        squad: { id: '4', name: 'BCV T20 1. Verbandsliga' },
        played: 0,
        won: 0,
        lost: 0,
        remaining: 1,
      },
    ])
  })

  it('leaves out fixtures without an ECC team', async () => {
    const season = await getBackendSeason({ token: 'jwt', playerId: 52 }, NOW)

    const sunday = season.months[1]?.days.find((day) => day.date === '2026-11-15')
    expect(sunday?.fixtures.map((item) => item.id)).toEqual(['fixture-61'])
  })

  it('shows the season without a squad for an unlinked account or one in no squad', async () => {
    const unlinked = await getBackendSeason({ token: 'jwt', playerId: null }, NOW)
    expect(unlinked.records).toEqual([])
    expect(paths().some((call) => call.path.startsWith('/season-squads'))).toBe(false)

    request.mockImplementation(respondWith([SEASON_SQUADS[1]]))
    expect((await getBackendSeason({ token: 'jwt', playerId: 52 }, NOW)).records).toEqual([])
  })
})
