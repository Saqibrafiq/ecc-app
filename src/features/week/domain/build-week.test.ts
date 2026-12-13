import { describe, expect, it } from 'vitest'

import { type TeamPractice, toLocalDate as day, toLocalTime as time } from '@/domain/club-rules'

import type { ScheduledEvent, Team } from '../types'
import { buildWeek, type WeekInput } from './build-week'

const ECC_I: Team = { id: 'ecc-1', name: 'ECC I' }
const ECC_II: Team = { id: 'ecc-2', name: 'ECC II' }
/** The member plays in ECC I's league squad; ECC I also has a T20 squad, ECC II its own. */
const SQUAD_I: Team = { id: '3', name: 'BCV Regionalliga Bayern' }
const SQUAD_I_T20: Team = { id: '1', name: 'BCV T20 Regionalliga Bayern' }
const SQUAD_II: Team = { id: '4', name: 'BCV T20 1. Verbandsliga' }

const MATCH: ScheduledEvent = {
  id: 'm1',
  kind: 'match',
  team: ECC_I,
  squad: SQUAD_I,
  date: day('2027-05-08'),
  startTime: time('11:00'),
  ground: 'Nürnberg',
  opponent: 'Nürnberg CC',
  competition: 'BCV Regionalliga',
  overs: 20,
  isHome: false,
}
const PRACTICE: ScheduledEvent = {
  id: 'p-week',
  kind: 'practice',
  team: ECC_I,
  date: day('2027-05-05'),
  startTime: time('18:30'),
  ground: 'Erlangen',
}
const OTHER_MATCH: ScheduledEvent = {
  ...MATCH,
  id: 'm2',
  team: ECC_II,
  squad: SQUAD_II,
  date: day('2027-05-09'),
}

const PRACTICES: TeamPractice[] = [
  { id: 'p1', date: day('2027-04-14'), isCancelled: false, isRecorded: true },
  { id: 'p2', date: day('2027-04-21'), isCancelled: false, isRecorded: true },
  { id: 'p3', date: day('2027-04-28'), isCancelled: false, isRecorded: true },
  { id: 'p-week', date: day('2027-05-05'), isCancelled: false, isRecorded: false },
]

function week(overrides: Partial<WeekInput> = {}) {
  return buildWeek({
    // Monday 3 May 2027, 10:00 in Erlangen.
    now: new Date('2027-05-03T08:00:00Z'),
    ownSquads: [SQUAD_I],
    ownTeamIds: [ECC_I.id],
    events: [OTHER_MATCH, MATCH, PRACTICE],
    answers: {},
    practices: PRACTICES,
    attendedPracticeIds: new Set(['p1', 'p3']),
    seasonStart: day('2027-03-15'),
    ...overrides,
  })
}

describe('buildWeek', () => {
  it("knows the member's squad, not their team: the team's other squad's match is not theirs", () => {
    const t20 = { ...OTHER_MATCH, id: 'm3', team: ECC_I, squad: SQUAD_I_T20 }
    const result = week({ events: [MATCH, PRACTICE, t20] })

    expect(result.ownEvents.map((event) => event.id)).toEqual(['p-week', 'm1'])
    expect(result.otherEvents.map((event) => event.id)).toEqual(['m3'])
  })

  it("makes both squads' matches and both teams' practices the member's in a 50-over and a T20 squad", () => {
    const eccII = { ...PRACTICE, id: 'p-ii', team: ECC_II, date: day('2027-05-06') }
    const result = week({
      ownSquads: [SQUAD_I, SQUAD_II],
      ownTeamIds: [ECC_I.id, ECC_II.id],
      events: [MATCH, PRACTICE, OTHER_MATCH, eccII],
    })

    expect(result.ownSquads).toEqual([SQUAD_I, SQUAD_II])
    expect(result.ownEvents.map((event) => event.id)).toEqual(['p-week', 'p-ii', 'm1', 'm2'])
    expect(result.otherEvents).toEqual([])
    expect(result.openAnswers).toBe(4)
  })

  it("keeps their team's practice the member's in a week their squad does not play", () => {
    const result = week({ events: [PRACTICE, OTHER_MATCH] })

    expect(result.ownEvents.map((event) => event.id)).toEqual(['p-week'])
    expect(result.otherEvents.map((event) => event.id)).toEqual(['m2'])
  })

  it("leaves the other team's practice open to join, but not the member's to answer", () => {
    const eccII = { ...PRACTICE, id: 'p-ii', team: ECC_II, date: day('2027-05-06') }
    const result = week({ events: [MATCH, eccII] })

    expect(result.ownEvents.map((event) => event.id)).toEqual(['m1'])
    expect(result.otherEvents.map((event) => event.id)).toEqual(['p-ii'])
  })

  it('lays out Monday to Sunday with today and the own squad’s events marked', () => {
    const { days, today } = week()

    expect(today).toBe('2027-05-03')
    expect(days.map((d) => d.date)).toEqual([
      '2027-05-03',
      '2027-05-04',
      '2027-05-05',
      '2027-05-06',
      '2027-05-07',
      '2027-05-08',
      '2027-05-09',
    ])
    expect(days.find((d) => d.isToday)?.date).toBe('2027-05-03')
    expect(days[2]?.markers).toEqual([{ kind: 'practice', isOwnSquad: true }])
    expect(days[5]?.markers).toEqual([{ kind: 'match', isOwnSquad: true }])
    // ECC II's squad's Sunday match is not on the member's strip.
    expect(days[6]?.markers).toEqual([])
  })

  it("marks the other team's practice too: practices are open to every member", () => {
    const thursday = { ...PRACTICE, id: 'p-ii', team: ECC_II, date: day('2027-05-06') }

    expect(week({ events: [OTHER_MATCH, MATCH, PRACTICE, thursday] }).days[3]?.markers).toEqual([
      { kind: 'practice', isOwnSquad: false },
    ])
  })

  it('puts the own squad first, in date order, and the other squads below', () => {
    const { ownEvents, otherEvents } = week()

    expect(ownEvents.map((e) => e.id)).toEqual(['p-week', 'm1'])
    expect(otherEvents.map((e) => e.id)).toEqual(['m2'])
  })

  it('gives each event its deadline from the club rules', () => {
    const { ownEvents } = week()
    const [practice, match] = ownEvents

    // Practice: 12 hours before 18:30 → 06:30 CEST. Match: end of Tuesday.
    expect(practice?.closesAt).toBe('2027-05-05T04:30:00.000Z')
    expect(match?.closesAt).toBe('2027-05-04T21:59:59.999Z')
    expect(match?.isOpen).toBe(true)
  })

  it('follows an admin’s deadline extension', () => {
    const { ownEvents } = week({ events: [{ ...MATCH, deadlineDay: 'thursday' }] })

    expect(ownEvents[0]?.closesAt).toBe('2027-05-06T21:59:59.999Z')
  })

  it('counts the open own-squad events still without an answer', () => {
    expect(week().openAnswers).toBe(2)
    expect(week({ answers: { m1: { answer: 'going', reason: null } } }).openAnswers).toBe(1)
  })

  it('carries the member’s answer and reason', () => {
    const { ownEvents } = week({
      answers: { 'p-week': { answer: 'not-going', reason: 'Working late' } },
    })

    expect(ownEvents[0]).toMatchObject({ answer: 'not-going', reason: 'Working late' })
  })

  it('does not count an event whose answers have closed', () => {
    // Wednesday 12:00: the practice (closed 06:30) and the match (closed Tuesday) no longer count.
    const result = week({ now: new Date('2027-05-05T10:00:00Z') })

    expect(result.ownEvents.every((event) => !event.isOpen)).toBe(true)
    expect(result.openAnswers).toBe(0)
  })

  it('shows the attendance standing for the next match', () => {
    const { attendance } = week()

    expect(attendance).toMatchObject({
      attended: 2,
      required: 2,
      isRuleActive: true,
      standing: 'met',
      countdown: { kind: 'met' },
    })
    expect(attendance?.slots.map((slot) => slot.outcome)).toEqual([
      'attended',
      'missed',
      'attended',
      'upcoming',
    ])
  })

  it('has no attendance standing in a week without a match', () => {
    expect(week({ events: [PRACTICE] }).attendance).toBeNull()
  })
})
