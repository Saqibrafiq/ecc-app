import 'server-only'

import { getLocalDate } from '@/domain/club-rules'
import { getCurrentMember, getSessionToken } from '@/features/auth'
import { getLedSquadIds, getSeason, getSeasonSquads } from '@/features/week'
import { getNow } from '@/shared/lib/clock'

/**
 * Who works on the captain's screens (ADR-0008): a season squad's captain, or its vice-captain
 * while the Board has them stand in, for that squad's matches; any of them for the club's
 * practices; an admin for everything. The backend checks the same (website ADR-0024).
 */
export type TeamActor = {
  token: string
  /** The squads (by competition) the member leads; empty for an admin, who may act for all. */
  squadIds: string[]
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

/** The club's practices (check-in, corrections): any captain and the Board. */
export function canManagePractices(actor: TeamActor): boolean {
  return actor.isAdmin || actor.squadIds.length > 0
}

export async function getTeamAccess(): Promise<TeamAccess> {
  const [member, token] = await Promise.all([getCurrentMember(), getSessionToken()])
  if (!member || !token) return { kind: 'signed-out' }
  if (member.role === 'admin') {
    return { kind: 'allowed', actor: { token, squadIds: [], isAdmin: true } }
  }
  if (member.playerId === null) return { kind: 'not-captain' }
  const squads = await getSeasonSquads({ as: 'member', token }, getSeason(getLocalDate(getNow())))
  const squadIds = getLedSquadIds(squads, member.playerId)
  if (squadIds.length === 0) return { kind: 'not-captain' }
  return { kind: 'allowed', actor: { token, squadIds, isAdmin: false } }
}
