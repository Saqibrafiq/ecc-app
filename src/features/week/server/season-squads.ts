import 'server-only'

import { z } from 'zod'

import type { LocalDate } from '@/domain/club-rules'
import { type BackendAuth, backendRequest } from '@/shared/backend/client'
import { toQuery } from '@/shared/backend/query'
import { listOf, relationIdSchema } from '@/shared/backend/schemas'

import type { Team } from '../types'
import { toTeam } from './map-backend'

/** A season has four competitions; a handful of seasons of history at most. */
const SQUADS_LIMIT = '50'

const seasonSquadDocSchema = z.object({
  // Queried at depth 1: the competition with its name and season.
  competition: z.object({ id: z.number(), name: z.string(), season: z.string().nullish() }),
  team: z.object({ id: z.number(), shortName: z.string() }),
  players: z.array(relationIdSchema).nullish(),
  captain: relationIdSchema.nullish(),
  viceCaptain: relationIdSchema.nullish(),
  isViceCaptainStandingIn: z.boolean().nullish(),
})

/** A competition's squad for the season (ADR-0008), as the app needs it. */
export type SeasonSquad = {
  /** The squad, named and identified by its competition: matches carry the same. */
  squad: Team
  /** The ECC team whose weekly practice the squad's players attend and its captains run. */
  team: Team
  playerIds: number[]
  captainId: number | null
  viceCaptainId: number | null
  isViceCaptainStandingIn: boolean
}

/** The season a day belongs to, as the website names it: the calendar year. */
export function getSeason(today: LocalDate): string {
  return today.slice(0, 4)
}

/** The season after this one, whose squads the Board sets up in winter. */
export function getNextSeason(season: string): string {
  return String(Number(season) + 1)
}

/**
 * The season's squads the reader may see: every squad for the Board and captains, their own for a
 * member (the website's access rules decide).
 */
export async function getSeasonSquads(auth: BackendAuth, season: string): Promise<SeasonSquad[]> {
  const [squads = []] = await getSquadsOfSeasons(auth, [season])
  return squads
}

/** The squads of each season asked for, in that order, read at once (see getSeasonSquads). */
export async function getSquadsOfSeasons(
  auth: BackendAuth,
  seasons: readonly string[],
): Promise<SeasonSquad[][]> {
  const { docs } = await backendRequest({
    path: `/season-squads${toQuery({ depth: '1', limit: SQUADS_LIMIT })}`,
    auth,
    schema: listOf(seasonSquadDocSchema),
  })
  return seasons.map((season) => toSeasonSquads(docs, season))
}

function toSeasonSquads(
  docs: readonly z.infer<typeof seasonSquadDocSchema>[],
  season: string,
): SeasonSquad[] {
  return (
    docs
      // A squad without players does not exist (ADR-0008): no switcher entry, no practice for it.
      .filter((doc) => doc.competition.season === season && (doc.players?.length ?? 0) > 0)
      .map((doc) => ({
        squad: { id: String(doc.competition.id), name: doc.competition.name },
        team: toTeam(doc.team),
        playerIds: doc.players ?? [],
        captainId: doc.captain ?? null,
        viceCaptainId: doc.viceCaptain ?? null,
        isViceCaptainStandingIn: doc.isViceCaptainStandingIn === true,
      }))
      .sort((a, b) => a.squad.name.localeCompare(b.squad.name))
  )
}

/**
 * The squads a player is in this season, by name: none, or one of each format at most (a T20 and a
 * 50-over squad, ADR-0008).
 */
export function findPlayerSquads(squads: readonly SeasonSquad[], playerId: number): SeasonSquad[] {
  return squads.filter((squad) => squad.playerIds.includes(playerId))
}

/** The squads a player leads: as captain, or as vice-captain while the Board has them stand in. */
export function getLedSquadIds(squads: readonly SeasonSquad[], playerId: number): string[] {
  return getLedSquads(squads, playerId).map((squad) => squad.squad.id)
}

/** The teams whose weekly practice a player runs: those of the squads they lead, once each. */
export function getLedTeamIds(squads: readonly SeasonSquad[], playerId: number): string[] {
  return [...new Set(getLedSquads(squads, playerId).map((squad) => squad.team.id))]
}

/** Whether a player leads a squad: its captain, or its vice-captain while standing in. */
export function leadsSquad(squad: SeasonSquad, playerId: number): boolean {
  return (
    squad.captainId === playerId ||
    (squad.viceCaptainId === playerId && squad.isViceCaptainStandingIn)
  )
}

function getLedSquads(squads: readonly SeasonSquad[], playerId: number): SeasonSquad[] {
  return squads.filter((squad) => leadsSquad(squad, playerId))
}
