import 'server-only'

import { z } from 'zod'

import type { LocalDate } from '@/domain/club-rules'
import { type BackendAuth, backendRequest } from '@/shared/backend/client'
import { toQuery } from '@/shared/backend/query'
import { listOf, relationIdSchema } from '@/shared/backend/schemas'

import type { Team } from '../types'

/** A season has four competitions; a handful of seasons of history at most. */
const SQUADS_LIMIT = '50'

const seasonSquadDocSchema = z.object({
  // Queried at depth 1: the competition with its name and season.
  competition: z.object({ id: z.number(), name: z.string(), season: z.string().nullish() }),
  players: z.array(relationIdSchema).nullish(),
  captain: relationIdSchema.nullish(),
  viceCaptain: relationIdSchema.nullish(),
  isViceCaptainStandingIn: z.boolean().nullish(),
})

/** A competition's squad for the season (ADR-0008), as the app needs it. */
export type SeasonSquad = {
  /** The squad, named and identified by its competition: matches carry the same. */
  squad: Team
  playerIds: number[]
  captainId: number | null
  viceCaptainId: number | null
  isViceCaptainStandingIn: boolean
}

/** The season a day belongs to, as the website names it: the calendar year. */
export function getSeason(today: LocalDate): string {
  return today.slice(0, 4)
}

/**
 * The season's squads the reader may see: every squad for the Board and captains, their own for a
 * member (the website's access rules decide).
 */
export async function getSeasonSquads(auth: BackendAuth, season: string): Promise<SeasonSquad[]> {
  const { docs } = await backendRequest({
    path: `/season-squads${toQuery({ depth: '1', limit: SQUADS_LIMIT })}`,
    auth,
    schema: listOf(seasonSquadDocSchema),
  })
  return docs
    .filter((doc) => doc.competition.season === season)
    .map((doc) => ({
      squad: { id: String(doc.competition.id), name: doc.competition.name },
      playerIds: doc.players ?? [],
      captainId: doc.captain ?? null,
      viceCaptainId: doc.viceCaptain ?? null,
      isViceCaptainStandingIn: doc.isViceCaptainStandingIn === true,
    }))
    .sort((a, b) => a.squad.name.localeCompare(b.squad.name))
}

/** The squad a player is in this season, or `null` (one squad per player, ADR-0008). */
export function findPlayerSquad(squads: readonly SeasonSquad[], playerId: number): Team | null {
  return squads.find((squad) => squad.playerIds.includes(playerId))?.squad ?? null
}

/** The squads a player leads: as captain, or as vice-captain while the Board has them stand in. */
export function getLedSquadIds(squads: readonly SeasonSquad[], playerId: number): string[] {
  return squads
    .filter(
      (squad) =>
        squad.captainId === playerId ||
        (squad.viceCaptainId === playerId && squad.isViceCaptainStandingIn),
    )
    .map((squad) => squad.squad.id)
}
