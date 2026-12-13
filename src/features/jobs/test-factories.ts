import { toLocalDate as day, toLocalTime as time } from '@/domain/club-rules'
import type { ScheduledEvent } from '@/features/week'

import type { JobMember, SquadState, TickInput } from './types'

export const ECC_I = { id: '1', name: 'ECC I' }
export const ECC_II = { id: '14', name: 'ECC II' }
/** The season squads (ADR-0008), named and identified by their competition. */
export const SQUAD_I = { id: '3', name: 'BCV Regionalliga Bayern' }
export const SQUAD_II = { id: '4', name: 'BCV T20 1. Verbandsliga' }
// The week of Monday 9 November 2026: ECC I's squad plays Saturday, after ECC I's Wednesday
// practice; ECC II's plays Sunday, after ECC II's Thursday practice (R-1). Answers for both
// matches close at the end of Tuesday.
export const MATCH_I: ScheduledEvent = {
  id: 'fixture-60',
  kind: 'match',
  team: ECC_I,
  squad: SQUAD_I,
  date: day('2026-11-14'),
  startTime: time('11:00'),
  ground: 'Nürnberg',
  opponent: 'NCC-I',
  isHome: false,
}
export const PRACTICE_I: ScheduledEvent = {
  id: 'practice-7',
  kind: 'practice',
  team: ECC_I,
  date: day('2026-11-11'),
  startTime: time('18:30'),
  ground: 'Erlangen',
}
export const MATCH_II: ScheduledEvent = {
  ...MATCH_I,
  id: 'fixture-61',
  team: ECC_II,
  squad: SQUAD_II,
  date: day('2026-11-15'),
  opponent: 'TSVGC',
}
export const PRACTICE_II: ScheduledEvent = {
  ...PRACTICE_I,
  id: 'practice-8',
  team: ECC_II,
  date: day('2026-11-12'),
}

/** The ECC team of each season squad: squad 3 is ECC I's, squad 4 ECC II's. */
const TEAM_OF_SQUAD: Readonly<Record<string, string>> = { '3': ECC_I.id, '4': ECC_II.id }
const teamOf = (squadId: string | null) =>
  squadId === null ? null : (TEAM_OF_SQUAD[squadId] ?? null)

/** A member with their squads' teams and the teams of the squads they lead. */
export function member(
  userId: number,
  playerId: number | null,
  squadIds: string | readonly string[] | null,
  overrides: Partial<Pick<JobMember, 'ledSquadIds' | 'isBoard'>> = {},
): JobMember {
  const ledSquadIds = overrides.ledSquadIds ?? []
  const own = squadIds === null ? [] : typeof squadIds === 'string' ? [squadIds] : [...squadIds]
  return {
    userId,
    playerId,
    squadIds: own,
    teamIds: [...new Set(own.flatMap((id) => teamOf(id) ?? []))],
    ledSquadIds,
    ledTeamIds: [...new Set(ledSquadIds.flatMap((id) => teamOf(id) ?? []))],
    isBoard: overrides.isBoard ?? false,
  }
}

export const MEMBERS: JobMember[] = [
  member(1, 101, '3', { ledSquadIds: ['3'] }),
  member(2, 102, '3'),
  member(3, 103, '4', { ledSquadIds: ['4'] }),
  // Not linked to a player yet, and linked but in no squad: nothing to answer.
  member(4, null, null),
  member(5, 105, null),
  // The Board: two admins, one of whom also plays.
  member(6, null, null, { isBoard: true }),
  member(7, 107, '4', { isBoard: true }),
]

/** An instant in Erlangen (CET, UTC+1 in November). */
export const at = (localDateTime: string) => new Date(`${localDateTime}+01:00`)

/** `count` players without an account who said Going. */
export const others = (count: number) =>
  new Set(Array.from({ length: count }, (_, index) => 1000 + index))

/** When the website last stamped a squad's status: Wednesday evening. */
export const STAMP = '2026-11-11T19:00:00.000Z'

export function squad(
  matchId: string,
  status: SquadState['status'],
  overrides: Partial<SquadState> = {},
): SquadState {
  return { matchId, status, statusChangedAt: STAMP, picks: [], ...overrides }
}

/** Monday 11:30 of that week, nothing answered, recorded or handed in yet. */
export function tickInput(overrides: Partial<TickInput> = {}): TickInput {
  return {
    now: at('2026-11-09T11:30'),
    // No placement notices unless a test asks for them.
    seasonSquads: [],
    events: [MATCH_I, PRACTICE_I, MATCH_II, PRACTICE_II],
    members: MEMBERS,
    answers: new Map(),
    going: new Map([
      ['practice-7', others(9)],
      ['fixture-60', others(14)],
    ]),
    recordedPracticeIds: new Set(),
    squads: [],
    attendance: [],
    ...overrides,
  }
}
