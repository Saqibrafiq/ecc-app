import type {
  AttendanceStanding,
  Countdown,
  DeadlineDay,
  LocalDate,
  LocalTime,
  PracticeOutcome,
  SquadRole,
  TeamPractice,
} from '@/domain/club-rules'

export type Answer = 'going' | 'not-going'
export type EventKind = 'match' | 'practice'

export type Team = {
  id: string
  name: string
}

/** A match or practice as scheduled, before anything about the member is known. */
export type ScheduledEvent = {
  id: string
  kind: EventKind
  /** The ECC team on the fixture or practice (ECC I, ECC II): shown, and checked for ECC I (R-4). */
  team: Team
  /**
   * Matches only: the season squad that plays it, named by its competition (ADR-0008). From the
   * 2027 season the squad, not the team, decides whose match it is and which captain leads it.
   */
  squad?: Team
  date: LocalDate
  /** Club-local start; a match may not have one yet. */
  startTime: LocalTime | null
  ground: string
  /** Matches only. */
  opponent?: string
  competition?: string
  /** Scheduled overs per innings, e.g. 20 for T20. */
  overs?: number
  isHome?: boolean
  /** Matches only: when availability closes; Tuesday unless the admin extended it. */
  deadlineDay?: DeadlineDay
}

/** A practice of any team this season, with its team: practices are open to every member. */
export type SeasonPractice = TeamPractice & { teamId: string }

export type MemberAnswer = {
  answer: Answer
  reason: string | null
}

/** A match whose squad is announced, with the member's place in it (`null`: not picked). */
export type SquadAnnouncement = { role: SquadRole | null }

/** An event as the member sees it this week. */
export type WeekEvent = ScheduledEvent & {
  /** When answers close, as an ISO instant. */
  closesAt: string
  isOpen: boolean
  isOwnSquad: boolean
  answer: Answer | null
  reason: string | null
  /** Matches only: set once the Board has announced the squad (UC-12). */
  announcement: SquadAnnouncement | null
}

/** One event on a day of the week strip. */
export type DayMarker = { kind: EventKind; isOwnSquad: boolean }

export type WeekDay = {
  date: LocalDate
  isToday: boolean
  /** The member's own team's events on that day. */
  /** What happens that day: the own team's events and every practice (open to all members). */
  markers: DayMarker[]
}

export type AttendanceSummary = {
  slots: { id: string; date: LocalDate; outcome: PracticeOutcome }[]
  attended: number
  required: number
  isRuleActive: boolean
  standing: AttendanceStanding
  countdown: Countdown
}

export type MyWeek = {
  today: LocalDate
  days: WeekDay[]
  /** The member's season squads (ADR-0008), at least one. */
  ownSquads: Team[]
  /** The member's own team first: display order only (R-7). */
  ownEvents: WeekEvent[]
  otherEvents: WeekEvent[]
  /** Open own-team events the member has not answered yet. */
  openAnswers: number
  /** For the member's next match, or `null` without one this week. */
  attendance: AttendanceSummary | null
}

/** An answer to save; `null` takes it back, so the event has no answer again. */
export type AnswerInput = { eventId: string; answer: Answer | null; reason: string | null }
export type AnswerOutcome = 'saved' | 'invalid' | 'closed' | 'unauthorized' | 'error'
/** Saves an answer on the server; the preview has none and keeps answers in the page. */
export type SaveAnswer = (input: AnswerInput) => Promise<{ status: AnswerOutcome }>
