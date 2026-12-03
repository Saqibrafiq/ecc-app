import 'server-only'

import { z } from 'zod'

import type { Member } from '@/features/auth'
import { getLocalDate } from '@/domain/club-rules'
import { findPlayerSquad, getLedSquadIds, getSeason, getSeasonSquads } from '@/features/week'
import { type BackendAuth, backendRequest } from '@/shared/backend/client'
import { getNow } from '@/shared/lib/clock'

import type { Profile } from '../types'

const playerSchema = z.object({ name: z.string() })

async function getPlayer(auth: BackendAuth, playerId: number) {
  return backendRequest({
    path: `/players/${String(playerId)}?depth=0`,
    auth,
    schema: playerSchema,
  })
}

/**
 * The member's profile, read as the member: their player record, this season's squad, and the
 * squads they lead (ADR-0008).
 */
export async function getBackendProfile(member: Member, token: string): Promise<Profile> {
  const auth: BackendAuth = { as: 'member', token }
  const { playerId } = member
  const base = { email: member.email, role: member.role }
  // An account without a player is in no squad, and the website lets it read none.
  if (playerId === null) {
    return {
      ...base,
      name: member.name ?? member.email,
      squadName: null,
      captainOfName: null,
      playerName: null,
    }
  }
  const [squads, player] = await Promise.all([
    getSeasonSquads(auth, getSeason(getLocalDate(getNow()))),
    getPlayer(auth, playerId),
  ])
  const ledIds = getLedSquadIds(squads, playerId)
  const ledNames = squads
    .filter((entry) => ledIds.includes(entry.squad.id))
    .map((entry) => entry.squad.name)

  return {
    ...base,
    name: member.name ?? player.name,
    squadName: findPlayerSquad(squads, playerId)?.squad.name ?? null,
    captainOfName: ledNames.length === 0 ? null : ledNames.join(' · '),
    playerName: player.name,
  }
}
