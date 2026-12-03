import {
  addDays,
  getWeekday,
  type LocalDate,
  startOfWeek,
  toLocalDate,
  type Weekday,
} from './local-time'

/** R-1: a team with a Saturday match practises on Wednesday; with a Sunday match, on Thursday. */
const PRACTICE_DAY_BEFORE: Partial<Record<Weekday, Weekday>> = {
  saturday: 'wednesday',
  sunday: 'thursday',
}

/**
 * R-1: in a week without a weekend match, ECC I practises on Wednesday and ECC II on Thursday, so
 * each team keeps its one practice a week. Other teams get no practice of their own.
 */
const DEFAULT_PRACTICE_DAY: Readonly<Record<string, Weekday>> = {
  'ECC I': 'wednesday',
  'ECC II': 'thursday',
}

/** R-1: weekly practices start in the week of 1 April. */
const PRACTICE_SEASON_START = '-04-01'

const DAY_INDEX_FROM_MONDAY: Record<Weekday, number> = {
  monday: 0,
  tuesday: 1,
  wednesday: 2,
  thursday: 3,
  friday: 4,
  saturday: 5,
  sunday: 6,
}

export type TeamFixture = {
  id: string
  teamId: string
  date: LocalDate
}

export type PlannedPractice = {
  teamId: string
  date: LocalDate
  /** The match the practice prepares for, or `null` in a week without one. */
  fixtureId: string | null
}

/** A team that holds a weekly practice (one with a season squad), and its day without a match. */
export type PracticeTeam = {
  id: string
  defaultDay: Weekday | null
}

/** A team's practice day in a week without a weekend match (R-1), or `null` for none. */
export function getDefaultPracticeDay(teamName: string): Weekday | null {
  return DEFAULT_PRACTICE_DAY[teamName] ?? null
}

/**
 * Whether a week has practices (R-1): from the week of 1 April, while the season still has a
 * fixture from that week on. `nextFixtureDate` is the first club fixture on or after `monday`.
 */
export function isPracticeWeek(monday: LocalDate, nextFixtureDate: LocalDate | null): boolean {
  const season = monday.slice(0, 4)
  if (nextFixtureDate?.slice(0, 4) !== season) return false
  return monday >= startOfWeek(toLocalDate(`${season}${PRACTICE_SEASON_START}`))
}

/**
 * The practice day for a match (R-1), or `null` for a match that is not on a weekend: those get no
 * automatic practice; the admin can add one by hand (Q-1).
 */
export function getPracticeDate(matchDate: LocalDate): LocalDate | null {
  const practiceDay = PRACTICE_DAY_BEFORE[getWeekday(matchDate)]
  if (practiceDay === undefined) return null
  return addDays(startOfWeek(matchDate), DAY_INDEX_FROM_MONDAY[practiceDay])
}

/**
 * The automatic practices for a set of fixtures: one per team per week, before that team's first
 * weekend match. A team playing on both Saturday and Sunday practises once, on Wednesday. Weeks
 * without a weekend match get none (Q-1).
 */
export function planPractices(fixtures: readonly TeamFixture[]): PlannedPractice[] {
  const byTeamAndWeek = new Map<string, PlannedPractice>()
  const inDateOrder = [...fixtures].sort((a, b) => a.date.localeCompare(b.date))

  for (const fixture of inDateOrder) {
    const date = getPracticeDate(fixture.date)
    if (date === null) continue
    const key = `${fixture.teamId}|${startOfWeek(fixture.date)}`
    if (byTeamAndWeek.has(key)) continue
    byTeamAndWeek.set(key, { teamId: fixture.teamId, date, fixtureId: fixture.id })
  }

  return [...byTeamAndWeek.values()]
}

/**
 * A practice week's practices (R-1): each practice team once, before its first weekend match of the
 * week, or on its default day without one.
 */
export function planWeekPractices(
  monday: LocalDate,
  teams: readonly PracticeTeam[],
  fixtures: readonly TeamFixture[],
): PlannedPractice[] {
  const forMatches = planPractices(
    fixtures.filter((fixture) => startOfWeek(fixture.date) === monday),
  )
  return teams.flatMap((team): PlannedPractice[] => {
    const forMatch = forMatches.find((practice) => practice.teamId === team.id)
    if (forMatch) return [forMatch]
    if (team.defaultDay === null) return []
    const date = addDays(monday, DAY_INDEX_FROM_MONDAY[team.defaultDay])
    return [{ teamId: team.id, date, fixtureId: null }]
  })
}
