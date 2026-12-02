import { type LocalDate, startOfWeek } from './local-time'

/** R-2: how many practice weeks are looked at, and in how many of them a player must have attended. */
export const ATTENDANCE_WINDOW = 4
export const REQUIRED_PRACTICES = 2

/**
 * The first day of the season `today` falls in: 1 January. Practices count from then on, pre-season
 * ones included, so last season's never do (R-11).
 */
export function getSeasonStart(today: LocalDate): LocalDate {
  return `${today.slice(0, 4)}-01-01` as LocalDate
}

export type TeamPractice = {
  id: string
  date: LocalDate
  isCancelled: boolean
  /** The captain has completed the check-in; anyone not marked present missed it. */
  isRecorded: boolean
}

/**
 * - `attended`: marked present by the captain.
 * - `missed`: the check-in is done and the player was not there.
 * - `upcoming`: the practice has not happened yet.
 * - `unrecorded`: it has happened but the captain has not done the check-in; nobody is counted
 *   as missing it until then.
 */
export type PracticeOutcome = 'attended' | 'missed' | 'upcoming' | 'unrecorded'

/** One practice week: the practice that speaks for it, and how the week went for the player. */
export type AttendanceSlot = {
  practice: TeamPractice
  outcome: PracticeOutcome
}

/**
 * - `met`: the rule is fulfilled.
 * - `possible`: not yet, but the practices still open can fulfil it.
 * - `out`: it can no longer be fulfilled for this match.
 */
export type AttendanceStanding = 'met' | 'possible' | 'out'

export type AttendanceStatus = {
  /** The practice weeks that count for the match, oldest first. */
  slots: AttendanceSlot[]
  attended: number
  /** Weeks still open: a practice to come or not yet recorded. */
  open: number
  /** Whether the rule applies yet: only once 4 practice weeks of this season count (R-11). */
  isRuleActive: boolean
  /** What the rule asks for: 2 once it applies, otherwise none. */
  required: number
  standing: AttendanceStanding
  stillNeeded: number
}

export type AttendanceInput = {
  /** The club's practices, every team's (any order); cancelled ones never count (Q-2). */
  practices: readonly TeamPractice[]
  /** Ids of the practices this player attended, including walk-ins. */
  attendedPracticeIds: ReadonlySet<string>
  /** The match the status is for. */
  matchDate: LocalDate
  /** Today in club-local time. */
  today: LocalDate
  /** Only practices from this day on count (pre-season included), so last season's never do. */
  seasonStart: LocalDate
}

function getOutcome(
  practice: TeamPractice,
  attended: ReadonlySet<string>,
  today: LocalDate,
): PracticeOutcome {
  if (attended.has(practice.id)) return 'attended'
  if (practice.isRecorded) return 'missed'
  return practice.date < today ? 'unrecorded' : 'upcoming'
}

function getStanding(attended: number, open: number, required: number): AttendanceStanding {
  if (attended >= required) return 'met'
  return attended + open >= required ? 'possible' : 'out'
}

/** Which practice speaks for its week: attended first, then one still open, then a missed one. */
const OUTCOME_RANK: Record<PracticeOutcome, number> = {
  attended: 0,
  upcoming: 1,
  unrecorded: 2,
  missed: 3,
}

/** A week's practices: a week exists only because a practice took place in it. */
type PracticeWeek = readonly [TeamPractice, ...TeamPractice[]]

/** The club's practices grouped by week (Monday to Sunday), oldest week first. */
function toWeeks(practices: readonly TeamPractice[]): PracticeWeek[] {
  const weeks = new Map<LocalDate, PracticeWeek>()
  for (const practice of [...practices].sort((a, b) => a.date.localeCompare(b.date))) {
    const week = startOfWeek(practice.date)
    const earlier = weeks.get(week)
    weeks.set(week, earlier ? [...earlier, practice] : [practice])
  }
  // Sorted by date first, so the weeks come in order.
  return [...weeks.values()]
}

type WindowInput = Pick<AttendanceInput, 'practices' | 'matchDate' | 'seasonStart'>

/** The practice weeks that count for a match (R-2, R-11, Q-9), each with its practices. */
function getCountingWeeks({ practices, matchDate, seasonStart }: WindowInput): PracticeWeek[] {
  const counted = practices.filter(
    (practice) =>
      !practice.isCancelled && practice.date >= seasonStart && practice.date < matchDate,
  )
  return toWeeks(counted).slice(-ATTENDANCE_WINDOW)
}

/**
 * Every practice in the weeks that count for a match: the only attendance the rule needs, so a
 * loader can read just these records instead of a whole season's.
 */
export function getCountingPracticeIds(input: WindowInput): string[] {
  return getCountingWeeks(input)
    .flat()
    .map((practice) => practice.id)
}

/**
 * A week's slot: attended if the player came to any of its practices, open while one is still to
 * come or unrecorded, missed only when every practice that week was recorded without them.
 */
function toSlot(
  week: PracticeWeek,
  attended: ReadonlySet<string>,
  today: LocalDate,
): AttendanceSlot {
  const slotOf = (practice: TeamPractice) => ({
    practice,
    outcome: getOutcome(practice, attended, today),
  })
  const [first, ...rest] = week
  return rest
    .map(slotOf)
    .reduce(
      (best, slot) => (OUTCOME_RANK[slot.outcome] < OUTCOME_RANK[best.outcome] ? slot : best),
      slotOf(first),
    )
}

/**
 * A player's standing under the attendance rule for one match (R-2): the last 4 weeks of this
 * season in which the club held a practice, pre-season included, up to the practice before the
 * match (Q-9). Practices are open to every member, so any team's practice counts, and attending
 * two in one week counts once (club decision, 26 Nov 2026). The rule applies once there are 4 such
 * weeks; before that, nobody needs a minimum (R-11).
 */
export function getAttendanceStatus(input: AttendanceInput): AttendanceStatus {
  const slots = getCountingWeeks(input).map((week) =>
    toSlot(week, input.attendedPracticeIds, input.today),
  )
  const attended = slots.filter((slot) => slot.outcome === 'attended').length
  const open = slots.filter((s) => s.outcome === 'upcoming' || s.outcome === 'unrecorded').length
  const isRuleActive = slots.length === ATTENDANCE_WINDOW
  const required = isRuleActive ? REQUIRED_PRACTICES : 0

  return {
    slots,
    attended,
    open,
    isRuleActive,
    required,
    standing: getStanding(attended, open, required),
    stillNeeded: Math.max(0, required - attended),
  }
}

export type Countdown =
  | { kind: 'met' }
  /** e.g. "attend 2 of the next 3" (R-3). */
  | { kind: 'needs'; needed: number; of: number }
  | { kind: 'out' }

/** What the player is told after each practice (R-3), derived from their status. */
export function getCountdown(status: AttendanceStatus): Countdown {
  switch (status.standing) {
    case 'met':
      return { kind: 'met' }
    case 'possible':
      return { kind: 'needs', needed: status.stillNeeded, of: status.open }
    case 'out':
      return { kind: 'out' }
  }
}
