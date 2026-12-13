import 'server-only'

import { z } from 'zod'

import { getCompetitionFormat, getLocalDate } from '@/domain/club-rules'
import type { TeamActor } from '@/features/team'
import { getClubTeams } from '@/features/week'
import { type BackendAuth, backendRequest } from '@/shared/backend/client'
import { toQuery } from '@/shared/backend/query'
import { listOf, relationIdSchema } from '@/shared/backend/schemas'

import { getPlanningSeason, type SeasonSquadDraft } from '../domain/season-squads'
import type { SeasonSquadEntry, SeasonSquadsOverview, SquadPlayer } from '../types'

/** Two seasons of competitions, a few each; every registered player of the club. */
const COMPETITIONS_LIMIT = '50'
const SQUADS_LIMIT = '50'
const PLAYERS_LIMIT = '500'

const competitionSchema = z.object({
  id: z.number(),
  name: z.string(),
  season: z.string(),
  maxOvers: z.number().int().positive(),
})
type Competition = z.infer<typeof competitionSchema>
const seasonSquadSchema = z.object({
  id: z.number(),
  competition: relationIdSchema,
  team: relationIdSchema.nullish(),
  players: z.array(relationIdSchema).nullish(),
  captain: relationIdSchema.nullish(),
  viceCaptain: relationIdSchema.nullish(),
  isViceCaptainStandingIn: z.boolean().nullish(),
})
type SeasonSquadDoc = z.infer<typeof seasonSquadSchema>

const authOf = (actor: TeamActor): BackendAuth => ({ as: 'member', token: actor.token })

/** The competitions of this season and the next: the Board plans the next once it exists. */
async function getCompetitions(auth: BackendAuth, thisYear: number) {
  const { docs } = await backendRequest({
    path: `/competitions${toQuery({
      'where[season][in]': `${String(thisYear)},${String(thisYear + 1)}`,
      depth: '0',
      limit: COMPETITIONS_LIMIT,
      sort: 'name',
    })}`,
    auth,
    schema: listOf(competitionSchema),
  })
  return docs
}

/** The stored squads of these competitions. */
export async function getSquadDocs(
  auth: BackendAuth,
  competitionIds: readonly number[],
): Promise<SeasonSquadDoc[]> {
  if (competitionIds.length === 0) return []
  const { docs } = await backendRequest({
    path: `/season-squads${toQuery({
      'where[competition][in]': competitionIds.join(','),
      depth: '0',
      limit: SQUADS_LIMIT,
    })}`,
    auth,
    schema: listOf(seasonSquadSchema),
  })
  return docs
}

async function getPlayers(auth: BackendAuth): Promise<SquadPlayer[]> {
  const { docs } = await backendRequest({
    path: `/players${toQuery({ depth: '0', limit: PLAYERS_LIMIT, sort: 'name' })}`,
    auth,
    schema: listOf(z.object({ id: z.number(), name: z.string() })),
  })
  return docs
}

/**
 * A competition with its squad for the editor. A stored squad without players counts as not
 * created: saving one empty removes it, and one emptied before that rule is read the same way.
 */
function toEntry(competition: Competition, doc: SeasonSquadDoc | undefined): SeasonSquadEntry {
  const draft: SeasonSquadDraft = {
    competitionId: competition.id,
    teamId: doc?.team ?? null,
    playerIds: doc?.players ?? [],
    captainId: doc?.captain ?? null,
    viceCaptainId: doc?.viceCaptain ?? null,
    isViceCaptainStandingIn: doc?.isViceCaptainStandingIn === true,
  }
  return {
    ...draft,
    competitionName: competition.name,
    format: getCompetitionFormat(competition.maxOvers),
    isCreated: draft.playerIds.length > 0,
  }
}

/**
 * The season squads for the Board (ADR-0008), read as the admin: every competition of the season
 * the Board plans, with its squad (or an empty one to create), the club teams and the players.
 */
export async function getSeasonSquadsOverview(
  actor: TeamActor,
  now: Date,
): Promise<SeasonSquadsOverview> {
  const auth = authOf(actor)
  const thisYear = Number(getLocalDate(now).slice(0, 4))
  const [competitions, teams, players] = await Promise.all([
    getCompetitions(auth, thisYear),
    getClubTeams(auth),
    getPlayers(auth),
  ])
  const season = getPlanningSeason(
    thisYear,
    competitions.map((competition) => competition.season),
  )
  const ofSeason = competitions.filter((competition) => competition.season === season)
  const docs = await getSquadDocs(
    auth,
    ofSeason.map((competition) => competition.id),
  )
  const squads: SeasonSquadEntry[] = ofSeason.map((competition) =>
    toEntry(
      competition,
      docs.find((doc) => doc.competition === competition.id),
    ),
  )
  return {
    season,
    teams: [...teams].map(([id, team]) => ({ id, name: team.name })).sort(byName),
    players,
    squads,
  }
}

function byName(a: { name: string }, b: { name: string }) {
  return a.name.localeCompare(b.name)
}
