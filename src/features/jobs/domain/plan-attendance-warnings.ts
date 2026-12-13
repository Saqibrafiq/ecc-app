import { getAttendanceStatus, getCountdown, getLocalDate } from '@/domain/club-rules'
import type { ScheduledEvent } from '@/features/week'

import type { DueNotification, JobMember, SquadAttendance, TickInput } from '../types'
import { players } from './recipients'

/** A squad of the practice's team with its next match this week: what a warning is about. */
type SquadMatch = { squad: SquadAttendance; match: ScheduledEvent }

/** The squad's next match this week: the one its attendance standing is for. */
function nextMatchOf(input: TickInput, squadId: string): ScheduledEvent | undefined {
  const today = getLocalDate(input.now)
  return input.events
    .filter((event) => event.kind === 'match' && event.squad?.id === squadId && event.date >= today)
    .toSorted((a, b) => a.date.localeCompare(b.date))[0]
}

/** The practice team's squads that play this week, each with its next match. */
function squadMatchesOf(input: TickInput, practice: ScheduledEvent): SquadMatch[] {
  return input.attendance
    .filter((squad) => squad.teamId === practice.team.id)
    .flatMap((squad) => {
      const match = nextMatchOf(input, squad.squadId)
      return match ? [{ squad, match }] : []
    })
}

/**
 * The match a player is warned about: the first of their squads' next matches, since the rule
 * counts the same practices for every squad (R-2) and the earliest match is the most urgent. A
 * squad that would select them anyway (R-8, R-13) is left out.
 */
function firstMatchFor(
  member: JobMember & { playerId: number },
  squadMatches: readonly SquadMatch[],
): SquadMatch | undefined {
  return squadMatches
    .filter(({ squad }) => member.squadIds.includes(squad.squadId))
    .filter(({ squad }) => !squad.selectableAnyway.has(member.playerId))
    .toSorted((a, b) => a.match.date.localeCompare(b.match.date))[0]
}

function warn(
  input: TickInput,
  practice: ScheduledEvent,
  member: JobMember & { playerId: number },
  { squad, match }: SquadMatch,
): DueNotification[] {
  const countdown = getCountdown(
    getAttendanceStatus({
      practices: squad.practices,
      attendedPracticeIds: squad.attended.get(member.playerId) ?? new Set(),
      matchDate: match.date,
      today: getLocalDate(input.now),
      seasonStart: squad.seasonStart,
    }),
  )
  if (countdown.kind === 'met') return []
  return [
    {
      kind: 'attendance',
      key: `attendance:${practice.id}:${String(member.userId)}`,
      userId: member.userId,
      match,
      countdown,
    },
  ]
}

/**
 * UC-8, R-3: once a team's practice is recorded, every player of the team's squads whom the
 * attendance rule (R-2) holds back for their next match this week learns what they still need, or
 * that they cannot be picked. A player in two of the team's squads (a T20 and a 50-over one) hears
 * once, about the first match. A player carried over (R-13) or excepted by the Board (R-8) is
 * selectable anyway and is not warned for that squad; nor is anyone before the rule applies
 * (R-11). Once per practice and player.
 */
export function planAttendanceWarnings(input: TickInput): DueNotification[] {
  return input.events
    .filter((event) => event.kind === 'practice' && input.recordedPracticeIds.has(event.id))
    .flatMap((practice) => {
      const squadMatches = squadMatchesOf(input, practice)
      return players(input.members).flatMap((member) => {
        const first = firstMatchFor(member, squadMatches)
        return first ? warn(input, practice, member, first) : []
      })
    })
}
