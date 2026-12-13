import {
  addDays,
  getAttendanceStatus,
  getAvailabilityDeadline,
  getCountdown,
  getLocalDate,
  getPracticeDeadline,
  isOpen,
  type LocalDate,
  startOfWeek,
  type TeamPractice,
  toLocalTime,
} from '@/domain/club-rules'

import type {
  AttendanceSummary,
  MemberAnswer,
  MyWeek,
  ScheduledEvent,
  SquadAnnouncement,
  Team,
  WeekDay,
  WeekEvent,
} from '../types'

const DAYS_PER_WEEK = 7
/** A practice without a stored start time starts at the usual hour. */
const DEFAULT_PRACTICE_TIME = toLocalTime('18:30')

export type WeekInput = {
  now: Date
  /** The member's season squads, named by their competitions: one of each format at most (ADR-0008). */
  ownSquads: readonly Team[]
  /** The ECC teams of those squads: their weekly practices are the member's own (ADR-0008). */
  ownTeamIds: readonly string[]
  /** Every team's events this week. */
  events: readonly ScheduledEvent[]
  /** The member's answers, by event id. */
  answers: Readonly<Record<string, MemberAnswer>>
  /** The own team's practices this season, for the attendance rule. */
  practices: readonly TeamPractice[]
  attendedPracticeIds: ReadonlySet<string>
  seasonStart: LocalDate
  /** Announced squads by event id, with the member's place; none while nothing is announced. */
  announcements?: ReadonlyMap<string, SquadAnnouncement>
}

/** When answers for an event close: the match deadline (R-5) or 12 hours before practice (Q-10). */
export function getEventDeadline(event: ScheduledEvent): Date {
  return event.kind === 'match'
    ? getAvailabilityDeadline(event.date, event.deadlineDay)
    : getPracticeDeadline(event.date, event.startTime ?? DEFAULT_PRACTICE_TIME)
}

/**
 * Whether an event is the member's own (ADR-0008): a match of one of their squads, or the weekly
 * practice of one of their squads' teams. Any other practice stays open to join, but is not theirs
 * to answer.
 */
function isOwnSquadEvent(event: ScheduledEvent, input: WeekInput): boolean {
  return event.kind === 'match'
    ? input.ownSquads.some((squad) => squad.id === event.squad?.id)
    : input.ownTeamIds.includes(event.team.id)
}

function toWeekEvent(event: ScheduledEvent, input: WeekInput): WeekEvent {
  const closesAt = getEventDeadline(event)
  const answer = input.answers[event.id]
  return {
    ...event,
    closesAt: closesAt.toISOString(),
    isOpen: isOpen(input.now, closesAt),
    isOwnSquad: isOwnSquadEvent(event, input),
    answer: answer?.answer ?? null,
    reason: answer?.reason ?? null,
    announcement: input.announcements?.get(event.id) ?? null,
  }
}

function byDateAndTime(a: ScheduledEvent, b: ScheduledEvent): number {
  return `${a.date} ${a.startTime ?? ''}`.localeCompare(`${b.date} ${b.startTime ?? ''}`)
}

function getAttendance(input: WeekInput, events: readonly WeekEvent[], today: LocalDate) {
  const match = events.find((event) => event.kind === 'match')
  if (!match) return null
  const status = getAttendanceStatus({
    practices: input.practices,
    attendedPracticeIds: input.attendedPracticeIds,
    matchDate: match.date,
    today,
    seasonStart: input.seasonStart,
  })
  const summary: AttendanceSummary = {
    slots: status.slots.map(({ practice, outcome }) => ({
      id: practice.id,
      date: practice.date,
      outcome,
    })),
    attended: status.attended,
    required: status.required,
    isRuleActive: status.isRuleActive,
    standing: status.standing,
    countdown: getCountdown(status),
  }
  return summary
}

/**
 * The member's week, Monday to Sunday, from the club rules: each event with its deadline and
 * answer, the days with their markers, how many answers are still needed, and the attendance
 * standing for the next match.
 */
export function buildWeek(input: WeekInput): MyWeek {
  const today = getLocalDate(input.now)
  const monday = startOfWeek(today)
  const events = [...input.events].sort(byDateAndTime).map((event) => toWeekEvent(event, input))
  const ownEvents = events.filter((event) => event.isOwnSquad)
  const otherEvents = events.filter((event) => !event.isOwnSquad)

  const days: WeekDay[] = Array.from({ length: DAYS_PER_WEEK }, (_, index) => {
    const date = addDays(monday, index)
    return {
      date,
      isToday: date === today,
      // Practices are open to every member, so each one shows; of the matches, only the own team's.
      markers: events
        .filter((event) => event.date === date && (event.isOwnSquad || event.kind === 'practice'))
        .map((event) => ({ kind: event.kind, isOwnSquad: event.isOwnSquad })),
    }
  })

  return {
    today,
    days,
    ownSquads: [...input.ownSquads],
    ownEvents,
    otherEvents,
    openAnswers: ownEvents.filter((event) => event.isOpen && event.answer === null).length,
    attendance: getAttendance(input, ownEvents, today),
  }
}
