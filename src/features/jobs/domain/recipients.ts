import type { ScheduledEvent } from '@/features/week'

import type { JobMember } from '../types'

/**
 * The members who lead any of these squads: the ones a selection or returned squad goes to. Each
 * once, also when they lead two of them.
 */
export function captainsOf(
  members: readonly JobMember[],
  squadIds: readonly string[],
): JobMember[] {
  return members.filter((member) => member.ledSquadIds.some((id) => squadIds.includes(id)))
}

/**
 * The members who run a practice (ADR-0008): the captains of its team's squads, or a vice-captain
 * standing in. Each once, also when they lead both of the team's squads.
 */
export function practiceCaptainsOf(
  members: readonly JobMember[],
  practice: ScheduledEvent,
): JobMember[] {
  return members.filter((member) => member.ledTeamIds.includes(practice.team.id))
}

/** The squad that plays a match, as a list: none for a fixture without a competition. */
export function squadOf(match: ScheduledEvent): string[] {
  return match.squad ? [match.squad.id] : []
}

/** Whether an event is the member's to answer: their squad's match, or their team's practice. */
export function isOwnEvent(event: ScheduledEvent, member: JobMember): boolean {
  return event.kind === 'match'
    ? member.squadId !== null && event.squad?.id === member.squadId
    : member.teamId !== null && event.team.id === member.teamId
}

/** The members linked to a player, with that player's id. */
export function players(members: readonly JobMember[]): (JobMember & { playerId: number })[] {
  return members.filter((member): member is JobMember & { playerId: number } => {
    return member.playerId !== null
  })
}
