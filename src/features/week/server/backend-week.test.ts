import { beforeEach, describe, expect, it, vi } from 'vitest'

const request = vi.hoisted(() => vi.fn())

vi.mock('server-only', () => ({}))
vi.mock('@/shared/backend/client', () => ({ backendRequest: request }))

const { getBackendWeek } = await import('./backend-week')

const MEMBER = { playerId: 52, token: 'jwt' }
// Monday 9 November 2026, 10:00 in Erlangen.
const NOW = new Date('2026-11-09T09:00:00Z')

const team = (id: number, shortName: string, isClubTeam: boolean) => ({
  id,
  name: shortName,
  shortName,
  isClubTeam,
})
const FIXTURES = [
  {
    id: 12,
    date: '2026-11-14T12:00:00.000Z',
    startTime: '11:00',
    team1: team(2, 'NCC-I', false),
    team2: team(1, 'ECC-I', true),
    ground: { name: 'Nürnberg', clubCode: 'NCC' },
    competition: { id: 3, name: 'BCV Regionalliga Bayern', maxOvers: 50 },
  },
  {
    id: 13,
    date: '2026-11-15T12:00:00.000Z',
    startTime: '13:00',
    team1: team(14, 'ECC-II', true),
    team2: team(3, 'TSVGC', false),
    ground: { name: 'Erlangen', clubCode: 'ECC' },
    competition: { id: 4, name: 'BCV T20 1. Verbandsliga', maxOvers: 20 },
  },
]
const practice = (id: number, teamId: number, day: string, extra: object = {}) => ({
  id,
  team: teamId,
  date: `${day}T12:00:00.000Z`,
  startTime: '18:30',
  ...extra,
})

/** The 2026 season's squads (ADR-0008): the member plays in competition 3's, ECC I's. */
const SEASON_SQUADS = [
  {
    competition: { id: 3, name: 'BCV Regionalliga Bayern', season: '2026' },
    team: { id: 1, shortName: 'ECC-I' },
    players: [52, 53],
  },
  {
    competition: { id: 4, name: 'BCV T20 1. Verbandsliga', season: '2026' },
    team: { id: 14, shortName: 'ECC-II' },
    players: [70],
  },
]

type Responses = {
  fixtures?: unknown[]
  seasonSquads?: unknown[]
  weekPractices?: unknown[][]
  answers?: unknown[]
  deadlines?: unknown[]
  nextMatch?: unknown[]
}

/** A fake backend that answers by path; repeated reads of the week's practices pop in order. */
function backend({
  fixtures = FIXTURES,
  seasonSquads = SEASON_SQUADS,
  weekPractices = [[]],
  answers = [],
  deadlines = [],
  nextMatch = [],
}: Responses = {}) {
  const practiceReads = [...weekPractices]
  request.mockImplementation(({ path, method = 'GET' }: { path: string; method?: string }) => {
    const respond = (value: unknown) => Promise.resolve(value)
    if (method === 'POST') return respond({ doc: {} })
    if (path.startsWith('/season-squads')) return respond({ docs: seasonSquads })
    if (path.startsWith('/teams')) {
      return respond({
        docs: [
          { id: 1, shortName: 'ECC-I' },
          { id: 14, shortName: 'ECC-II' },
        ],
      })
    }
    if (path.startsWith('/fixtures') && path.includes('competition%5D')) {
      return respond({ docs: nextMatch })
    }
    if (path.startsWith('/fixtures')) return respond({ docs: fixtures })
    // The season's practices, every team's: the only practice read without an end date.
    if (path.startsWith('/practice-sessions?') && !path.includes('less_than')) {
      return respond({
        docs: [
          practice(1, 1, '2026-10-21', { isRecorded: true }),
          practice(3, 1, '2026-11-04', { isRecorded: true }),
        ],
      })
    }
    if (path.startsWith('/practice-sessions')) return respond({ docs: practiceReads.shift() ?? [] })
    if (path.startsWith('/squads')) return respond({ docs: deadlines })
    if (path.startsWith('/availability-responses')) return respond({ docs: answers })
    if (path.startsWith('/attendance')) return respond({ docs: [{ practice: 1 }, { practice: 3 }] })
    throw new Error(`unexpected ${method} ${path}`)
  })
}

const posts = () =>
  request.mock.calls
    .map(([options]) => options as { method?: string; body?: unknown })
    .filter((options) => options.method === 'POST')

beforeEach(() => {
  request.mockReset()
})

describe('getBackendWeek', () => {
  it("reports a member the Board has not put in one of this season's squads", async () => {
    backend({
      seasonSquads: [{ ...SEASON_SQUADS[0], competition: { id: 1, name: 'Old', season: '2025' } }],
    })

    await expect(getBackendWeek(MEMBER, NOW)).resolves.toEqual({ kind: 'no-squad' })
  })

  it('creates the week’s practices from the weekend matches, as the service account', async () => {
    backend({
      weekPractices: [[], [practice(5, 1, '2026-11-11'), practice(6, 14, '2026-11-12')]],
    })

    const result = await getBackendWeek(MEMBER, NOW)

    expect(posts()).toEqual([
      expect.objectContaining({
        auth: { as: 'service' },
        body: { team: 1, date: '2026-11-11T12:00:00.000Z', startTime: '18:30', fixture: 12 },
      }),
      expect.objectContaining({
        body: { team: 14, date: '2026-11-12T12:00:00.000Z', startTime: '18:30', fixture: 13 },
      }),
    ])
    if (result.kind !== 'week') throw new Error('expected a week')
    expect(result.week.ownEvents.map((event) => event.id)).toEqual(['practice-5', 'fixture-12'])
    expect(result.week.otherEvents.map((event) => event.id)).toEqual(['practice-6', 'fixture-13'])
    expect(result.week.ownSquads).toEqual([{ id: '3', name: 'BCV Regionalliga Bayern' }])
  })

  it("makes a 50-over and a T20 squad's matches and both teams' practices the member's", async () => {
    const [league, t20] = SEASON_SQUADS
    backend({
      seasonSquads: [league, { ...t20, players: [52, 70] }],
      weekPractices: [[practice(5, 1, '2026-11-11'), practice(6, 14, '2026-11-12')]],
    })

    const result = await getBackendWeek(MEMBER, NOW)

    if (result.kind !== 'week') throw new Error('expected a week')
    expect(result.week.ownSquads.map((squad) => squad.id)).toEqual(['3', '4'])
    expect(result.week.ownEvents.map((event) => event.id)).toEqual([
      'practice-5',
      'practice-6',
      'fixture-12',
      'fixture-13',
    ])
    expect(result.week.otherEvents).toEqual([])
    const nextMatchRead = request.mock.calls
      .map(([options]) => (options as { path: string }).path)
      .find((path) => path.includes('competition%5D'))
    expect(nextMatchRead).toContain('where%5Bcompetition%5D%5Bin%5D=3%2C4')
  })

  it('ignores a squad the Board emptied: its team gets no practice for it', async () => {
    const [league, t20] = SEASON_SQUADS
    backend({ seasonSquads: [league, { ...t20, players: [] }] })

    await getBackendWeek(MEMBER, NOW)

    expect(posts().map((post) => (post.body as { team: number }).team)).toEqual([1])
  })

  it("puts a team's practice on its default day in a week it has no weekend match", async () => {
    backend({ fixtures: [FIXTURES[0]] })

    await getBackendWeek(MEMBER, NOW)

    expect(posts().map((post) => post.body)).toEqual([
      { team: 1, date: '2026-11-11T12:00:00.000Z', startTime: '18:30', fixture: 12 },
      // ECC II has no match this week: its practice is on Thursday, for no fixture (R-1).
      { team: 14, date: '2026-11-12T12:00:00.000Z', startTime: '18:30', fixture: undefined },
    ])
  })

  it('creates no practice once the season has no fixture left', async () => {
    backend({ fixtures: [] })

    await getBackendWeek(MEMBER, NOW)

    expect(posts()).toEqual([])
  })

  it('creates nothing when the practices already exist, and hides cancelled ones', async () => {
    backend({
      weekPractices: [
        [practice(5, 1, '2026-11-11'), practice(6, 14, '2026-11-12', { isCancelled: true })],
      ],
    })

    const result = await getBackendWeek(MEMBER, NOW)

    expect(posts()).toEqual([])
    if (result.kind !== 'week') throw new Error('expected a week')
    expect(result.week.otherEvents.map((event) => event.id)).toEqual(['fixture-13'])
  })

  it('carries the member’s answers, attendance, deadline extensions and the next match', async () => {
    backend({
      weekPractices: [[practice(5, 1, '2026-11-11'), practice(6, 14, '2026-11-12')]],
      answers: [{ id: 1, fixture: 12, practice: null, response: 'going', reason: null }],
      deadlines: [{ fixture: 12, status: 'open', deadlineDay: 'thursday' }],
      nextMatch: [{ ...FIXTURES[0], id: 20, date: '2026-11-21T12:00:00.000Z' }],
    })

    const result = await getBackendWeek(MEMBER, NOW)

    if (result.kind !== 'week') throw new Error('expected a week')
    const match = result.week.ownEvents.find((event) => event.id === 'fixture-12')
    expect(match).toMatchObject({ answer: 'going', closesAt: '2026-11-12T22:59:59.999Z' })
    expect(result.week.attendance).toMatchObject({ attended: 2, standing: 'met' })
    expect(result.nextMatch).toMatchObject({ id: 'fixture-20', date: '2026-11-21' })
    expect(match?.announcement).toBeNull()
  })

  it("marks an announced squad with the member's place in it, or none", async () => {
    backend({
      deadlines: [
        {
          fixture: 12,
          status: 'approved',
          deadlineDay: 'tuesday',
          picks: [
            { player: 7, role: 'playing' },
            { player: 52, role: 'twelfth' },
          ],
        },
        // The other team's squad, announced without the member; its picks may be hidden.
        { fixture: 13, status: 'approved', deadlineDay: 'tuesday' },
      ],
    })

    const result = await getBackendWeek(MEMBER, NOW)

    if (result.kind !== 'week') throw new Error('expected a week')
    expect(result.week.ownEvents.find((event) => event.id === 'fixture-12')?.announcement).toEqual({
      role: 'twelfth',
    })
    expect(
      result.week.otherEvents.find((event) => event.id === 'fixture-13')?.announcement,
    ).toEqual({
      role: null,
    })
  })

  it('runs every member read as the member, and only the practice planning as the service', async () => {
    backend({ weekPractices: [[practice(5, 1, '2026-11-11'), practice(6, 14, '2026-11-12')]] })

    await getBackendWeek(MEMBER, NOW)

    const reads = request.mock.calls.map(
      ([options]) => options as { path: string; auth?: { as: string } },
    )
    const serviceReads = reads.filter((options) => options.auth?.as === 'service')
    // The week's practices, whether the season goes on, and which teams have a squad.
    expect([...new Set(serviceReads.map((options) => options.path.split('?')[0]))].sort()).toEqual([
      '/fixtures',
      '/practice-sessions',
      '/season-squads',
    ])
    expect(
      reads
        .filter((options) => options.auth?.as !== 'service')
        .every((options) => {
          return options.auth?.as === 'member'
        }),
    ).toBe(true)
  })

  it('reads no squads in a week without matches', async () => {
    request.mockImplementation(({ path }: { path: string }) => {
      if (path.startsWith('/season-squads')) return Promise.resolve({ docs: SEASON_SQUADS })
      if (path.startsWith('/squads')) throw new Error('should not read squads')
      return Promise.resolve({ docs: [] })
    })

    const result = await getBackendWeek(MEMBER, NOW)

    expect(result).toMatchObject({ kind: 'week', nextMatch: null })
  })
})
