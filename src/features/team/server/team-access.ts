import 'server-only'

import { getLocalDate } from '@/domain/club-rules'
import { getCurrentMember, getSessionToken } from '@/features/auth'
import { getLedSquadIds, getLedTeamIds, getSeason, getSeasonSquads } from '@/features/week'
import { getNow } from '@/shared/lib/clock'

/**
 * Who works on the captain's screens (ADR-0008): a season squad's captain, or its vice-captain
 * while the Board has them stand in, for that squad's matches and its team's weekly practice; an
 * admin for everything. The backend checks the same (website ADR-0024).
 */
export type TeamActor = {
  token: string
  /** The squads (by competition) the member leads; empty for an admin, who may act for all. */
  squadIds: string[]
  /** The ECC teams of those squads: their weekly practices are the member's to check in. */
  teamIds: string[]
  isAdmin: boolean
}

export type TeamAccess =
  | { kind: 'allowed'; actor: TeamActor }
  | { kind: 'signed-out' }
  /** Signed in, but neither leading a squad nor an admin: the captain's screens are not theirs. */
  | { kind: 'not-captain' }

/** A squad's matches: its captain (or standing-in vice-captain) and the Board. */
export function canManageSquad(actor: TeamActor, squadId: string | null | undefined): boolean {
  return actor.isAdmin || (typeof squadId === 'string' && actor.squadIds.includes(squadId))
}

/** A team's practice (check-in, corrections): the captains of the team's squads and the Board. */
export function canManagePractice(actor: TeamActor, teamId: string | null | undefined): boolean {
  return actor.isAdmin || (typeof teamId === 'string' && actor.teamIds.includes(teamId))
}

export async function getTeamAccess(): Promise<TeamAccess> {
  const [member, token] = await Promise.all([getCurrentMember(), getSessionToken()])
  if (!member || !token) return { kind: 'signed-out' }
  if (member.role === 'admin') {
    return { kind: 'allowed', actor: { token, squadIds: [], teamIds: [], isAdmin: true } }
  }
  if (member.playerId === null) return { kind: 'not-captain' }
  const squads = await getSeasonSquads({ as: 'member', token }, getSeason(getLocalDate(getNow())))
  const squadIds = getLedSquadIds(squads, member.playerId)
  if (squadIds.length === 0) return { kind: 'not-captain' }
  const teamIds = getLedTeamIds(squads, member.playerId)
  return { kind: 'allowed', actor: { token, squadIds, teamIds, isAdmin: false } }
}
