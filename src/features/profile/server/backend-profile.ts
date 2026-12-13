import 'server-only'

import { z } from 'zod'

import type { Member } from '@/features/auth'
import { getLocalDate } from '@/domain/club-rules'
import {
  findPlayerSquads,
  getLedSquadIds,
  getNextSeason,
  getSeason,
  getSquadsOfSeasons,
  type SeasonSquad,
} from '@/features/week'
import { type BackendAuth, backendRequest } from '@/shared/backend/client'
import { toQuery } from '@/shared/backend/query'
import { listOf } from '@/shared/backend/schemas'
import { getNow } from '@/shared/lib/clock'
import { PLAYING_ROLES } from '@/shared/ui/role-icon'

import type { MySquad, Profile, SquadMate } from '../types'

const playerSchema = z.object({ id: z.number(), name: z.string() })
const squadMateSchema = playerSchema.extend({ playingRole: z.enum(PLAYING_ROLES).nullish() })

async function getPlayer(auth: BackendAuth, playerId: number) {
  return backendRequest({
    path: `/players/${String(playerId)}?depth=0`,
    auth,
    schema: playerSchema,
  })
}

/** A squad's players (never none: the member is one); a signed-in member may read them all. */
async function getSquadPlayers(auth: BackendAuth, playerIds: readonly number[]) {
  const { docs } = await backendRequest({
    path: `/players${toQuery({ depth: '0', 'where[id][in]': playerIds.join(',') })}`,
    auth,
    schema: listOf(squadMateSchema),
  })
  return new Map(docs.map((doc) => [doc.id, doc]))
}

const ROLE_ORDER = { captain: 0, 'vice-captain': 1 } as const

function bySquadOrder(a: SquadMate, b: SquadMate): number {
  const rank = (mate: SquadMate) => (mate.role === null ? 2 : ROLE_ORDER[mate.role])
  return rank(a) - rank(b) || a.name.localeCompare(b.name)
}

type OwnSquad = { entry: SeasonSquad; season: string; playerId: number }

/** Next season's squads once the member is in one (the Board plans them in winter), else this season's. */
function getOwnSquads(
  seasons: { season: string; squads: readonly SeasonSquad[] }[],
  playerId: number,
): OwnSquad[] {
  for (const { season, squads } of seasons) {
    const own = findPlayerSquads(squads, playerId)
    if (own.length > 0) return own.map((entry) => ({ entry, season, playerId }))
  }
  return []
}

async function getMySquad(
  auth: BackendAuth,
  { entry, season, playerId }: OwnSquad,
): Promise<MySquad> {
  const found = await getSquadPlayers(auth, entry.playerIds)
  const nameOf = (id: number | null) => (id === null ? null : (found.get(id)?.name ?? null))
  const roleOf = (id: number): SquadMate['role'] => {
    if (id === entry.captainId) return 'captain'
    return id === entry.viceCaptainId ? 'vice-captain' : null
  }
  const players = entry.playerIds
    // A player the reader may not see (none today) is left out rather than shown nameless.
    .flatMap((id): SquadMate[] => {
      const player = found.get(id)
      if (!player) return []
      return [
        {
          id,
          name: player.name,
          role: roleOf(id),
          playingRole: player.playingRole ?? null,
          isSelf: id === playerId,
        },
      ]
    })
    .sort(bySquadOrder)

  return {
    id: entry.squad.id,
    name: entry.squad.name,
    season,
    teamName: entry.team.name,
    captainName: nameOf(entry.captainId),
    viceCaptainName: nameOf(entry.viceCaptainId),
    isViceCaptainStandingIn: entry.isViceCaptainStandingIn,
    players,
  }
}

/**
 * The member's profile, read as the member: their player record, their season squad with its
 * players, and the squads they lead this season (ADR-0008). From the winter on the Board sets up
 * next season's squads; once the member is in one, that is the squad they see.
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
      squads: [],
      captainOfName: null,
      playerName: null,
    }
  }
  const season = getSeason(getLocalDate(getNow()))
  const nextSeason = getNextSeason(season)
  const [[squads = [], nextSquads = []], player] = await Promise.all([
    getSquadsOfSeasons(auth, [season, nextSeason]),
    getPlayer(auth, playerId),
  ])
  const ledIds = getLedSquadIds(squads, playerId)
  const ledNames = squads
    .filter((entry) => ledIds.includes(entry.squad.id))
    .map((entry) => entry.squad.name)
  const own = getOwnSquads(
    [
      { season: nextSeason, squads: nextSquads },
      { season, squads },
    ],
    playerId,
  )

  return {
    ...base,
    name: member.name ?? player.name,
    squads: await Promise.all(own.map((entry) => getMySquad(auth, entry))),
    captainOfName: ledNames.length === 0 ? null : ledNames.join(' · '),
    playerName: player.name,
  }
}
