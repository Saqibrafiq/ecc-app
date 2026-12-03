import { beforeEach, describe, expect, it, vi } from 'vitest'

const request = vi.hoisted(() => vi.fn())

vi.mock('server-only', () => ({}))
vi.mock('@/shared/backend/client', async () => {
  const actual = await vi.importActual<typeof BackendClient>('@/shared/backend/client')
  return { BackendError: actual.BackendError, backendRequest: request }
})

import type * as BackendClient from '@/shared/backend/client'

const { BackendError } = await import('@/shared/backend/client')
const { getBackendTeamWeek, loadCheckIn, loadSelection } = await import('./backend-team')

const CAPTAIN = { squadIds: ['3'], teamIds: ['1'], token: 'jwt', isAdmin: false }
const OTHER_CAPTAIN = { squadIds: ['4'], teamIds: ['14'], token: 'jwt', isAdmin: false }
const ADMIN = { squadIds: [], teamIds: [], token: 'jwt', isAdmin: true }
// Wednesday 11 November 2026, 21:00 in Erlangen.
const NOW = new Date('2026-11-11T20:00:00Z')

const team = (id: number, shortName: string, isClubTeam: boolean) => ({
  id,
  name: shortName,
  shortName,
  isClubTeam,
})
const FIXTURE = {
  id: 60,
  date: '2026-11-14T12:00:00.000Z',
  startTime: '11:00',
  team1: team(2, 'NCC-I', false),
  team2: team(1, 'ECC-I', true),
  ground: { name: 'Nürnberg', clubCode: 'NCC' },
  competition: { id: 3, name: 'BCV Regionalliga Bayern', maxOvers: 50 },
}
const SQUAD_I = { id: '3', name: 'BCV Regionalliga Bayern' }
const SQUAD_II = { id: '4', name: 'BCV T20 1. Verbandsliga' }
/** The 2026 season's squads (ADR-0008): ECC I's in competition 3, ECC II's in 4. */
const SEASON_SQUADS = [
  {
    competition: { id: 4, name: SQUAD_II.name, season: '2026' },
    team: { id: 14, shortName: 'ECC-II' },
    players: [70, 71],
    captain: 71,
  },
  {
    competition: { id: 3, name: SQUAD_I.name, season: '2026' },
    team: { id: 1, shortName: 'ECC-I' },
    players: [52, 53, 54, 55],
    captain: 53,
  },
  // Another season's squad never counts.
  {
    competition: { id: 1, name: 'Old league', season: '2025' },
    team: { id: 1, shortName: 'ECC-I' },
    players: [52],
    captain: 52,
  },
]
/** ECC I's weekly practice, Wednesday before its Saturday match (R-1). */
const PRACTICE = { id: 6, team: 1, date: '2026-11-11T12:00:00.000Z', startTime: '18:30' }
/** ECC II's weekly practice on Thursday, its default day without a weekend match (R-1). */
const ECC_II_PRACTICE = { id: 7, team: 14, date: '2026-11-12T12:00:00.000Z', isCancelled: true }
const PLAYERS = [
  { id: 52, name: 'Saqib Rafiq', isEcc1Eligible: true },
  { id: 53, name: 'Ali Shaan', isEcc1Eligible: true },
  { id: 54, name: 'Bilal Mir', isEcc1Eligible: true },
  { id: 55, name: 'Omar Farooq', isEcc1Eligible: false },
]
const SQUAD = {
  id: 9,
  fixture: 60,
  status: 'open',
  picks: [],
  noShows: [],
  exceptions: [55],
  note: null,
}

type Backend = {
  practice?: object | 'missing'
  fixture?: object | 'missing'
  squads?: unknown[][]
  previousFixtures?: unknown[]
  previousSquad?: object | null
  records?: unknown[]
  answers?: unknown[]
  createFails?: boolean
  corrections?: unknown[]
  squadSummaries?: unknown[]
}

type Request = { path: string; method?: string; schema: { parse: (raw: unknown) => unknown } }

/** The fixtures inside a query's date window, so a week and the week before differ. */
function inWindow(path: string) {
  const params = new URLSearchParams(path.slice(path.indexOf('?')))
  const from = params.get('where[date][greater_than_equal]') ?? ''
  const to = params.get('where[date][less_than]') ?? '9999'
  return [FIXTURE].filter((fixture) => fixture.date >= from && fixture.date < to)
}

/** A fake backend that answers by path; repeated squad reads pop in order. */
function backend({
  practice = PRACTICE,
  fixture = FIXTURE,
  squads = [[SQUAD]],
  previousFixtures = [],
  previousSquad = null,
  records = [],
  answers = [],
  createFails = false,
  corrections = [],
  squadSummaries = [{ fixture: 60, status: 'submitted' }],
}: Backend = {}) {
  const squadReads = [...squads]
  request.mockImplementation(({ path, method = 'GET', schema }: Request) => {
    // Like the real client, a response goes through the caller's schema.
    const respond = (value: unknown) => Promise.resolve(schema.parse(value))
    const missing = () => Promise.reject(new BackendError(404, 'Not Found'))
    if (method === 'POST') {
      return createFails ? Promise.reject(new BackendError(400, 'invalid')) : respond({})
    }
    if (path.startsWith('/practice-sessions/'))
      return practice === 'missing' ? missing() : respond(practice)
    if (path.startsWith('/fixtures/')) return fixture === 'missing' ? missing() : respond(fixture)
    if (path.startsWith('/fixtures') && path.includes('sort=-date')) {
      return respond({ docs: previousFixtures })
    }
    if (path.startsWith('/fixtures')) return respond({ docs: inWindow(path) })
    if (path.startsWith('/teams')) {
      return respond({
        docs: [
          { id: 1, shortName: 'ECC-I' },
          { id: 14, shortName: 'ECC-II' },
        ],
      })
    }
    // The season's practices, every team's: the only practice read without an end date.
    if (path.startsWith('/practice-sessions?') && !path.includes('less_than')) {
      return respond({
        docs: [
          { id: 3, team: 1, date: '2026-10-21T12:00:00.000Z', isRecorded: true },
          { id: 4, team: 1, date: '2026-10-28T12:00:00.000Z', isRecorded: true },
          { id: 5, team: 1, date: '2026-11-04T12:00:00.000Z', isRecorded: true },
          { ...PRACTICE, isRecorded: true },
        ],
      })
    }
    if (path.startsWith('/practice-sessions')) {
      return respond({
        docs: [PRACTICE, ECC_II_PRACTICE],
      })
    }
    if (path.startsWith('/season-squads')) return respond({ docs: SEASON_SQUADS })
    if (path.startsWith('/squads') && path.includes('fixture%5D%5Bin')) {
      return respond({ docs: squadSummaries })
    }
    if (path.startsWith('/squads') && path.includes('%5Bequals%5D=59')) {
      return respond({ docs: previousSquad ? [previousSquad] : [] })
    }
    if (path.startsWith('/squads')) return respond({ docs: squadReads.shift() ?? [] })
    if (path.startsWith('/players')) return respond({ docs: PLAYERS })
    if (path.startsWith('/attendance-corrections')) return respond({ docs: corrections })
    if (path.startsWith('/availability-responses')) return respond({ docs: answers })
    if (path.startsWith('/attendance') && path.includes('practice%5D%5Bequals')) {
      return respond({ docs: records })
    }
    if (path.startsWith('/attendance')) {
      return respond({
        docs: [52, 53, 55].flatMap((player) => [
          { player, practice: 4 },
          { player, practice: 5 },
        ]),
      })
    }
    throw new Error(`unexpected ${method} ${path}`)
  })
}

const calls = () =>
  request.mock.calls.map(([options]) => options as { path: string; method?: string })

/** The player ids a request for players asked for. */
const requestedPlayerIds = () => {
  const path = calls().find((call) => call.path.startsWith('/players'))?.path ?? ''
  return new URLSearchParams(path.split('?')[1]).get('where[id][in]')
}

beforeEach(() => {
  request.mockReset()
})

describe('getBackendTeamWeek', () => {
  it("lists its team's practice with the check-in and the squad's matches", async () => {
    backend()

    const week = await getBackendTeamWeek(CAPTAIN, null, NOW)

    expect(week.team).toEqual(SQUAD_I)
    expect(week.choices).toEqual([])
    expect(week.practices).toEqual([
      expect.objectContaining({
        event: expect.objectContaining({ team: { id: '1', name: 'ECC I' } }) as unknown,
        practiceId: 6,
        isRecorded: false,
        isCancelled: false,
        canCheckIn: true,
      }),
    ])
    expect(week.matches).toEqual([
      expect.objectContaining({ fixtureId: 60, squadStatus: 'submitted' }),
    ])
  })

  it('opens the check-in only on the practice day, and treats a match without squad as open', async () => {
    backend()
    request.mockImplementationOnce(() => Promise.resolve({ docs: [] }))

    const week = await getBackendTeamWeek(CAPTAIN, null, new Date('2026-11-10T09:00:00Z'))

    expect(week.practices[0]?.canCheckIn).toBe(false)
  })

  it("shows another team's captain their own practice and none of this squad's matches", async () => {
    backend()
    const week = await getBackendTeamWeek(OTHER_CAPTAIN, null, NOW)

    expect(week).toMatchObject({ team: SQUAD_II, matches: [] })
    expect(week.practices).toEqual([
      expect.objectContaining({ practiceId: 7, isCancelled: true, canCheckIn: false }),
    ])
    expect(calls().some((call) => call.path.includes('fixture%5D%5Bin'))).toBe(false)
  })

  it('has no squad for a captain whose squad is not in this season', async () => {
    backend()
    const week = await getBackendTeamWeek({ ...CAPTAIN, squadIds: ['1'], teamIds: [] }, null, NOW)

    expect(week).toMatchObject({
      team: { id: '', name: '' },
      choices: [],
      practices: [],
      matches: [],
      corrections: [],
    })
    expect(calls().some((call) => call.path.startsWith('/attendance-corrections'))).toBe(false)
  })
})

describe('getBackendTeamWeek: correction requests', () => {
  it("lists the open requests at its team's practices, oldest practice first", async () => {
    backend({
      corrections: [
        {
          id: 2,
          note: null,
          player: { name: 'Bilal Mir' },
          practice: { date: '2026-11-04T12:00:00.000Z' },
        },
        {
          id: 1,
          note: 'Came late',
          player: { name: 'Ali Shaan' },
          practice: { date: '2026-10-28T12:00:00.000Z' },
        },
      ],
    })

    const { corrections } = await getBackendTeamWeek(CAPTAIN, null, NOW)

    expect(corrections).toEqual([
      { id: 1, playerName: 'Ali Shaan', practiceDate: '2026-10-28', note: 'Came late' },
      { id: 2, playerName: 'Bilal Mir', practiceDate: '2026-11-04', note: '' },
    ])
    const path = calls().find((call) => call.path.startsWith('/attendance-corrections'))?.path
    expect(path).toContain('where%5Bstatus%5D%5Bequals%5D=requested')
    expect(path).toContain('where%5Bteam%5D%5Bin%5D=1')
  })
})

describe('getBackendTeamWeek for an admin', () => {
  it("shows the requested squad, with this season's squads to switch to", async () => {
    backend()

    const week = await getBackendTeamWeek(ADMIN, '4', NOW)

    expect(week.team).toEqual(SQUAD_II)
    expect(week.choices).toEqual([SQUAD_I, SQUAD_II])
    expect(week.matches).toEqual([])
    // The practice of the squad's team: ECC II's.
    expect(week.practices.map((practice) => practice.practiceId)).toEqual([7])
  })

  it('falls back to the first squad for an unknown or missing choice', async () => {
    backend()
    await expect(getBackendTeamWeek(ADMIN, '99', NOW)).resolves.toMatchObject({ team: SQUAD_I })

    backend()
    await expect(getBackendTeamWeek(ADMIN, null, NOW)).resolves.toMatchObject({ team: SQUAD_I })
  })
})

describe('loadCheckIn', () => {
  it('lists Going players first, with nobody ticked before the check-in', async () => {
    backend({
      answers: [
        { player: 54, response: 'going' },
        { player: 53, response: 'not-going' },
      ],
    })

    const data = await loadCheckIn(CAPTAIN, 6, NOW)

    expect(data?.checkIn).toMatchObject({ practiceId: 6, canCheckIn: true, isRecorded: false })
    expect(data?.checkIn.players.map((p) => [p.name, p.isPresent])).toEqual([
      ['Bilal Mir', false],
      ['Saqib Rafiq', false],
      ['Ali Shaan', false],
      ['Omar Farooq', false],
    ])
  })

  it('shows the recorded attendance and reads walk-ins from other squads by id', async () => {
    backend({
      practice: { ...PRACTICE, isRecorded: true, isCancelled: true },
      records: [{ id: 1, player: 90, attended: true }],
    })

    const data = await loadCheckIn(CAPTAIN, 6, NOW)

    expect(data?.checkIn).toMatchObject({ isRecorded: true, isCancelled: true, canCheckIn: false })
    expect(data?.records).toEqual([{ id: 1, playerId: '90', attended: true }])
    // The players of the team's squads, then everyone recorded.
    expect(requestedPlayerIds()).toBe('52,53,54,55,90')
  })

  it('lists a player from the other squad who said Going: practices are open to every member', async () => {
    backend({
      answers: [
        { player: 52, response: 'going' },
        { player: 91, response: 'going' },
        { player: 92, response: 'not-going' },
      ],
    })

    await loadCheckIn(CAPTAIN, 6, NOW)

    expect(requestedPlayerIds()).toBe('52,53,54,55,91')
  })

  it("lets the team's captain and an admin check in ECC II's practice", async () => {
    for (const actor of [OTHER_CAPTAIN, ADMIN]) {
      backend({ practice: { ...ECC_II_PRACTICE, isCancelled: false } })

      const data = await loadCheckIn(actor, 7, NOW)

      expect(data).toMatchObject({ teamId: 14 })
      expect(data?.checkIn.practice.team).toEqual({ id: '14', name: 'ECC II' })
    }
  })

  it("keeps a captain out of the other team's practice", async () => {
    backend({ practice: { ...ECC_II_PRACTICE, isCancelled: false } })

    await expect(loadCheckIn(CAPTAIN, 7, NOW)).resolves.toBeNull()
  })

  it("lists the team's squad players and anyone who said Going, in a week without a match", async () => {
    backend({
      practice: { ...ECC_II_PRACTICE, isCancelled: false },
      answers: [{ player: 52, response: 'going' }],
    })

    await loadCheckIn(OTHER_CAPTAIN, 7, NOW)

    expect(requestedPlayerIds()).toBe('70,71,52')
  })

  it('has nothing for a member who leads no squad, or a missing practice', async () => {
    backend()
    await expect(loadCheckIn({ ...CAPTAIN, squadIds: [], teamIds: [] }, 6, NOW)).resolves.toBeNull()

    backend({ practice: 'missing' })
    await expect(loadCheckIn(CAPTAIN, 999, NOW)).resolves.toBeNull()
  })

  it('lets other failures reach the error boundary', async () => {
    request.mockRejectedValue(new BackendError(500, 'down'))

    await expect(loadCheckIn(CAPTAIN, 6, NOW)).rejects.toThrow('down')
  })
})

describe('loadSelection', () => {
  it('builds the candidates from the Going answers, with their eligibility', async () => {
    backend({
      answers: [
        { player: 52, response: 'going' },
        { player: 54, response: 'going' },
        { player: 55, response: 'going' },
        { player: 53, response: 'not-going' },
      ],
    })

    const data = await loadSelection(CAPTAIN, 60, NOW)

    expect(data?.squadId).toBe(9)
    expect(data?.selection).toMatchObject({
      fixtureId: 60,
      status: 'open',
      notGoing: 1,
      awaiting: 0,
      picks: [],
    })
    const verdicts = data?.selection.candidates.map((c) => [c.name, c.eligibility.verdict])
    expect(verdicts).toEqual([
      ['Omar Farooq', 'selectable'],
      ['Saqib Rafiq', 'selectable'],
      ['Bilal Mir', 'not-selectable'],
    ])
    expect(data?.selection.candidates[0]?.eligibility.override).toBe('exception')
    // The candidates come from the match's season squad.
    expect(requestedPlayerIds()).toBe('52,53,54,55')
  })

  it("marks the last announced squad's 12th man and reserves, and its no-shows sit out", async () => {
    backend({
      previousFixtures: [{ id: 59 }],
      previousSquad: {
        ...SQUAD,
        id: 8,
        fixture: 59,
        status: 'approved',
        picks: [
          { player: 52, role: 'playing' },
          { player: 53, role: 'twelfth' },
          { player: { id: 54 }, role: 'reserve' },
        ],
        noShows: [52],
      },
      squads: [[{ ...SQUAD, note: 'Check the openers', picks: [{ player: 55, role: 'playing' }] }]],
      answers: [
        { player: 52, response: 'going' },
        { player: 53, response: 'going' },
        { player: 54, response: 'not-going' },
      ],
    })

    const data = await loadSelection(CAPTAIN, 60, NOW)

    expect(data?.selection.candidates.map((c) => c.name)).not.toContain('Bilal Mir')
    expect(data?.selection.note).toBe('Check the openers')
    expect(data?.selection.picks).toEqual([{ playerId: '55', role: 'playing' }])
    const byName = new Map(data?.selection.candidates.map((c) => [c.name, c]))
    expect(byName.get('Ali Shaan')?.isCarriedOver).toBe(true)
    expect(byName.get('Saqib Rafiq')?.eligibility.reasons).toContain('no-show')
  })

  it('ignores a previous squad that was never announced', async () => {
    backend({
      previousFixtures: [{ id: 59 }],
      previousSquad: { ...SQUAD, fixture: 59, picks: [{ player: 53, role: 'twelfth' }] },
      answers: [{ player: 53, response: 'going' }],
    })

    const data = await loadSelection(CAPTAIN, 60, NOW)

    expect(data?.selection.candidates).toEqual([
      expect.objectContaining({ name: 'Ali Shaan', isCarriedOver: false }),
    ])
  })

  it('creates a missing squad as the service account and reads it back', async () => {
    backend({ squads: [[], [SQUAD]] })

    await expect(loadSelection(CAPTAIN, 60, NOW)).resolves.toMatchObject({ squadId: 9 })
    expect(request).toHaveBeenCalledWith(
      expect.objectContaining({
        method: 'POST',
        path: '/squads',
        auth: { as: 'service' },
        body: { fixture: 60 },
      }),
    )
  })

  it('fails with the reason when the squad can neither be created nor read', async () => {
    backend({ squads: [[], []], createFails: true })

    const error = await loadSelection(CAPTAIN, 60, NOW).catch((caught: unknown) => caught)

    expect(error).toBeInstanceOf(Error)
    expect((error as Error).message).toContain('could not be created or read')
    expect((error as Error).cause).toBeInstanceOf(BackendError)
  })

  it("lets an admin select for any squad's match, with the squad's deadline and exceptions", async () => {
    backend({
      fixture: { ...FIXTURE, competition: { id: 4, name: SQUAD_II.name, maxOvers: 20 } },
      squads: [[{ ...SQUAD, deadlineDay: 'thursday' }]],
    })

    await expect(loadSelection(ADMIN, 60, NOW)).resolves.toMatchObject({
      deadlineDay: 'thursday',
      exceptionIds: ['55'],
    })
  })

  it("has nothing for another squad's match, a fixture without the club, or a missing one", async () => {
    backend({ fixture: { ...FIXTURE, competition: { id: 4, name: SQUAD_II.name, maxOvers: 20 } } })
    await expect(loadSelection(CAPTAIN, 60, NOW)).resolves.toBeNull()

    backend({ fixture: { ...FIXTURE, team2: team(3, 'TSV', false) } })
    await expect(loadSelection(CAPTAIN, 60, NOW)).resolves.toBeNull()

    backend({ fixture: 'missing' })
    await expect(loadSelection(CAPTAIN, 60, NOW)).resolves.toBeNull()
  })
})

describe('getBackendTeamWeek: no-shows still to record', () => {
  /** Monday 16 November: the week's match on the 14th has been played. */
  const AFTER = new Date('2026-11-16T09:00:00Z')

  it('flags an announced match that was played and never checked', async () => {
    backend({ squadSummaries: [{ fixture: 60, status: 'approved' }] })

    const week = await getBackendTeamWeek(CAPTAIN, null, AFTER)

    expect(week.matches.map((match) => [match.fixtureId, match.needsNoShows])).toEqual([[60, true]])
  })

  it('does not flag a match still to be played, one already checked, or one not announced', async () => {
    backend({ squadSummaries: [{ fixture: 60, status: 'approved' }] })
    const beforeTheMatch = await getBackendTeamWeek(CAPTAIN, null, NOW)
    expect(beforeTheMatch.matches[0]?.needsNoShows).toBe(false)

    backend({
      squadSummaries: [
        { fixture: 60, status: 'approved', noShowsRecordedAt: '2026-11-14T18:00:00.000Z' },
      ],
    })
    const checked = await getBackendTeamWeek(CAPTAIN, null, AFTER)
    expect(checked.matches[0]?.needsNoShows).toBe(false)
  })

  it("keeps last week's announced match listed, so its match day stays reachable", async () => {
    // The signed sheet is due the Tuesday after the match (UC-22, § 25 DCB-SPO).
    backend({ squadSummaries: [{ fixture: 60, status: 'approved' }] })
    const announced = await getBackendTeamWeek(CAPTAIN, null, AFTER)
    expect(announced.matches.map((match) => match.fixtureId)).toEqual([60])

    // One never announced has no match day to reach, so it drops off.
    backend({ squadSummaries: [{ fixture: 60, status: 'submitted' }] })
    const notAnnounced = await getBackendTeamWeek(CAPTAIN, null, AFTER)
    expect(notAnnounced.matches).toEqual([])
  })
})
