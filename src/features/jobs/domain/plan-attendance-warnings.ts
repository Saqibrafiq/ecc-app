import { getAttendanceStatus, getCountdown, getLocalDate } from '@/domain/club-rules'
import type { ScheduledEvent } from '@/features/week'

import type { DueNotification, SquadAttendance, TickInput } from '../types'
import { getPreparedSquadIds, players } from './recipients'

/** The squad's next match this week: the one its attendance standing is for. */
function nextMatchOf(input: TickInput, squadId: string): ScheduledEvent | undefined {
  const today = getLocalDate(input.now)
  return input.events
    .filter((event) => event.kind === 'match' && event.squad?.id === squadId && event.date >= today)
    .toSorted((a, b) => a.date.localeCompare(b.date))[0]
}

function warn(
  input: TickInput,
  practice: ScheduledEvent,
  match: ScheduledEvent,
  squad: SquadAttendance,
): DueNotification[] {
  const today = getLocalDate(input.now)
  return players(input.members)
    .filter((member) => member.squadId === squad.squadId)
    .filter((member) => !squad.selectableAnyway.has(member.playerId))
    .flatMap((member): DueNotification[] => {
      const countdown = getCountdown(
        getAttendanceStatus({
          practices: squad.practices,
          attendedPracticeIds: squad.attended.get(member.playerId) ?? new Set(),
          matchDate: match.date,
          today,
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
    })
}

/**
 * UC-8, R-3: once a practice is recorded, every player of a squad it prepares whom the attendance
 * rule (R-2) holds back for the week's match learns what they still need, or that they cannot be
 * picked. A player carried over (R-13) or excepted by the Board (R-8) is selectable anyway and is
 * not warned; nor is anyone before the rule applies (R-11). Once per practice and player.
 */
export function planAttendanceWarnings(input: TickInput): DueNotification[] {
  return input.events
    .filter((event) => event.kind === 'practice' && input.recordedPracticeIds.has(event.id))
    .flatMap((practice) =>
      getPreparedSquadIds(input.events, practice).flatMap((squadId) => {
        const match = nextMatchOf(input, squadId)
        const squad = input.attendance.find((item) => item.squadId === squadId)
        return match && squad ? warn(input, practice, match, squad) : []
      }),
    )
}
