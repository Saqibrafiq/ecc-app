import type { CompetitionFormat, DeadlineDay, SquadPick } from '@/domain/club-rules'
import type { Candidate, SquadSelection, SquadStatus } from '@/features/team'
import type { ScheduledEvent } from '@/features/week'
import type { PlayingRole } from '@/shared/ui/role-icon'

import type { SeasonSquadDraft } from './domain/season-squads'

/** One of the week's matches as the Board sees it: where its squad stands. */
export type BoardMatch = {
  event: ScheduledEvent
  fixtureId: number
  squadStatus: SquadStatus
  deadlineDay: DeadlineDay
}

/** A match's squad for the Board's review: the captain's picks, the deadline, the exceptions. */
export type BoardSquad = {
  selection: SquadSelection
  deadlineDay: DeadlineDay
  /** When availability closes with that deadline, as an ISO instant. */
  closesAt: string
  /** Going players the rules block, and those the Board already allowed: exception candidates. */
  blocked: Candidate[]
  exceptionIds: string[]
  /** The picks with each player's name, in squad order: XI, 12th man, reserves. */
  squad: (SquadPick & { name: string; playingRole: PlayingRole | null })[]
}

export type BoardOutcome = 'saved' | 'invalid' | 'not-allowed' | 'unauthorized' | 'error'
export type BoardActionResult = { status: BoardOutcome }

/** The Board's decisions on a squad; the preview has none and keeps them in the page. */
export type BoardActions = {
  approve: (input: { fixtureId: number }) => Promise<BoardActionResult>
  sendBack: (input: { fixtureId: number; note: string }) => Promise<BoardActionResult>
  setDeadline: (input: {
    fixtureId: number
    deadlineDay: DeadlineDay
  }) => Promise<BoardActionResult>
  setException: (input: {
    fixtureId: number
    playerId: string
    isAllowed: boolean
  }) => Promise<BoardActionResult>
}

/** A player the Board can put in a squad. */
export type SquadPlayer = { id: number; name: string }

/** A competition of the season with its squad as stored, or empty while not created (ADR-0008). */
export type SeasonSquadEntry = SeasonSquadDraft & {
  competitionName: string
  /** T20 or one-day, by the competition's overs: a player is in one squad of each at most. */
  format: CompetitionFormat
  isCreated: boolean
}

/** The Board's season squads: every competition of the season, the club teams and the players. */
export type SeasonSquadsOverview = {
  season: string
  teams: { id: number; name: string }[]
  players: SquadPlayer[]
  squads: SeasonSquadEntry[]
}

/** How saving a squad went; `refused` carries the website's reason. */
export type SeasonSquadOutcome =
  'saved' | 'removed' | 'invalid' | 'refused' | 'unauthorized' | 'error'
export type SaveSeasonSquadResult = { status: SeasonSquadOutcome; reason?: string }
export type SaveSeasonSquad = (draft: SeasonSquadDraft) => Promise<SaveSeasonSquadResult>
