import { getPracticeDate } from '@/domain/club-rules'
import type { ScheduledEvent } from '@/features/week'

import type { JobMember } from '../types'

/**
 * The members who lead any of these squads: the ones a check-in, selection or returned squad goes
 * to. Each once, also when they lead two of them.
 */
export function captainsOf(
  members: readonly JobMember[],
  squadIds: readonly string[],
): JobMember[] {
  return members.filter((member) => member.ledSquadIds.some((id) => squadIds.includes(id)))
}

/** The squad that plays a match, as a list: none for a fixture without a competition. */
export function squadOf(match: ScheduledEvent): string[] {
  return match.squad ? [match.squad.id] : []
}

/**
 * The squads a practice prepares (R-1, ADR-0008): those whose match this week it comes before,
 * Wednesday for Saturday and Thursday for Sunday. Practices are the club's, so this is the link.
 */
export function getPreparedSquadIds(
  events: readonly ScheduledEvent[],
  practice: ScheduledEvent,
): string[] {
  const ids = events
    .filter((event) => event.kind === 'match' && getPracticeDate(event.date) === practice.date)
    .flatMap(squadOf)
  return [...new Set(ids)]
}

/** Whether an event is the squad's: its match, or a practice that prepares one. */
export function isSquadEvent(
  events: readonly ScheduledEvent[],
  event: ScheduledEvent,
  squadId: string,
): boolean {
  return event.kind === 'match'
    ? event.squad?.id === squadId
    : getPreparedSquadIds(events, event).includes(squadId)
}

/** The members linked to a player, with that player's id. */
export function players(members: readonly JobMember[]): (JobMember & { playerId: number })[] {
  return members.filter((member): member is JobMember & { playerId: number } => {
    return member.playerId !== null
  })
}
