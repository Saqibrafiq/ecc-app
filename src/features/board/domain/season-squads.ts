import type { CompetitionFormat } from '@/domain/club-rules'

/**
 * The Board's season squads (ADR-0008): one squad per competition of the season, with its ECC team,
 * its players, a captain and a vice-captain who stands in only while the Board says so. The website
 * enforces the same rules (website ADR-0024); these give the Board instant feedback while editing.
 */
export type SeasonSquadDraft = {
  competitionId: number
  teamId: number | null
  playerIds: readonly number[]
  captainId: number | null
  viceCaptainId: number | null
  isViceCaptainStandingIn: boolean
}

/** Why a draft cannot be saved yet. */
export type DraftProblem =
  | 'no-players'
  | 'no-team'
  | 'captain-not-in-squad'
  | 'vice-not-in-squad'
  | 'same-captain-and-vice'
  | 'standing-in-without-vice'

/** What a squad card warns about: what the Board still has to settle. */
export type SquadWarning = 'not-created' | 'no-players' | 'no-captain' | 'no-vice-captain'

/**
 * The reasons a draft would be refused, in the order the editor shows them; none: it can be saved.
 * A new squad needs a player: an empty one would only be removed again (see getSaveAction).
 */
export function getDraftProblems(
  draft: SeasonSquadDraft,
  { isNew = false }: { isNew?: boolean } = {},
): DraftProblem[] {
  const problems: DraftProblem[] = []
  if (isNew && draft.playerIds.length === 0) problems.push('no-players')
  const isInSquad = (id: number | null) => id === null || draft.playerIds.includes(id)
  if (draft.teamId === null) problems.push('no-team')
  if (!isInSquad(draft.captainId)) problems.push('captain-not-in-squad')
  if (!isInSquad(draft.viceCaptainId)) problems.push('vice-not-in-squad')
  if (draft.captainId !== null && draft.captainId === draft.viceCaptainId) {
    problems.push('same-captain-and-vice')
  }
  if (draft.isViceCaptainStandingIn && draft.viceCaptainId === null) {
    problems.push('standing-in-without-vice')
  }
  return problems
}

/**
 * What saving a draft does. A squad exists only while it has players: saving a stored squad
 * without any removes it, so the competition is back to "not created" and its team to no squad.
 */
export type SaveAction = 'create' | 'save' | 'remove'

export function getSaveAction(draft: SeasonSquadDraft, isCreated: boolean): SaveAction {
  if (!isCreated) return 'create'
  return draft.playerIds.length === 0 ? 'remove' : 'save'
}

/** The draft with a player added, at most once. */
export function addPlayer(draft: SeasonSquadDraft, playerId: number): SeasonSquadDraft {
  if (draft.playerIds.includes(playerId)) return draft
  return { ...draft, playerIds: [...draft.playerIds, playerId] }
}

/**
 * The draft without a player. A captain or vice-captain who leaves the squad leaves the role too,
 * and nobody stands in without a vice-captain.
 */
export function removePlayer(draft: SeasonSquadDraft, playerId: number): SeasonSquadDraft {
  const viceCaptainId = draft.viceCaptainId === playerId ? null : draft.viceCaptainId
  return {
    ...draft,
    playerIds: draft.playerIds.filter((id) => id !== playerId),
    captainId: draft.captainId === playerId ? null : draft.captainId,
    viceCaptainId,
    isViceCaptainStandingIn: viceCaptainId === null ? false : draft.isViceCaptainStandingIn,
  }
}

/**
 * The draft with a new captain or vice-captain. A player cannot hold both: naming them to one role
 * clears the other.
 */
export function setLeader(
  draft: SeasonSquadDraft,
  role: 'captain' | 'viceCaptain',
  playerId: number | null,
): SeasonSquadDraft {
  if (role === 'captain') {
    const isVice = playerId !== null && draft.viceCaptainId === playerId
    return {
      ...draft,
      captainId: playerId,
      viceCaptainId: isVice ? null : draft.viceCaptainId,
      isViceCaptainStandingIn: isVice ? false : draft.isViceCaptainStandingIn,
    }
  }
  return {
    ...draft,
    viceCaptainId: playerId,
    captainId: playerId !== null && draft.captainId === playerId ? null : draft.captainId,
    isViceCaptainStandingIn: playerId === null ? false : draft.isViceCaptainStandingIn,
  }
}

/** A squad with the format of its competition: what a player's other squads are checked by. */
export type FormatSquad = Pick<SeasonSquadDraft, 'competitionId' | 'playerIds'> & {
  format: CompetitionFormat
}

/**
 * Which other squad of the season, in the same format as the one being edited, a player is in, by
 * competition id, or `null`. A player may be in one T20 and one 50-over squad (R-9).
 */
export function findOtherSquad(
  squads: readonly FormatSquad[],
  playerId: number,
  competitionId: number,
): number | null {
  const format = squads.find((squad) => squad.competitionId === competitionId)?.format
  const other = squads.find(
    (squad) =>
      squad.competitionId !== competitionId &&
      squad.format === format &&
      squad.playerIds.includes(playerId),
  )
  return other?.competitionId ?? null
}

/** What a squad still lacks, for its card. A squad not created yet lacks everything else too. */
export function getSquadWarnings(squad: SeasonSquadDraft & { isCreated: boolean }): SquadWarning[] {
  if (!squad.isCreated) return ['not-created']
  const warnings: SquadWarning[] = []
  if (squad.playerIds.length === 0) warnings.push('no-players')
  if (squad.captainId === null) warnings.push('no-captain')
  if (squad.viceCaptainId === null) warnings.push('no-vice-captain')
  return warnings
}

/** The players in no squad of the season, by id. */
export function getUnplacedPlayerIds(
  playerIds: readonly number[],
  squads: readonly Pick<SeasonSquadDraft, 'playerIds'>[],
): number[] {
  const placed = new Set(squads.flatMap((squad) => squad.playerIds))
  return playerIds.filter((id) => !placed.has(id))
}

/**
 * The season the Board plans: next year's once its competitions exist (squads are named in March,
 * so the Board prepares them in winter), else this year's.
 */
export function getPlanningSeason(thisYear: number, seasonsWithCompetitions: readonly string[]) {
  const next = String(thisYear + 1)
  return seasonsWithCompetitions.includes(next) ? next : String(thisYear)
}
