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

/**
 * Whether an event is the member's to answer: a match of one of their squads, or the practice of
 * one of their squads' teams.
 */
export function isOwnEvent(event: ScheduledEvent, member: JobMember): boolean {
  return event.kind === 'match'
    ? event.squad !== undefined && member.squadIds.includes(event.squad.id)
    : member.teamIds.includes(event.team.id)
}

/** The members linked to a player, with that player's id. */
export function players(members: readonly JobMember[]): (JobMember & { playerId: number })[] {
  return members.filter((member): member is JobMember & { playerId: number } => {
    return member.playerId !== null
  })
}
