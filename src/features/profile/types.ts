import type { Role } from '@/features/auth'
import type { PlayingRole } from '@/shared/ui/role-icon'

/** A player of the member's season squad, and whether they lead it. */
export type SquadMate = {
  id: number
  name: string
  role: 'captain' | 'vice-captain' | null
  /** Batter, bowler, all-rounder or wicketkeeper, as the website records it. */
  playingRole: PlayingRole | null
  /** The signed-in member themself. */
  isSelf: boolean
}

/** The season squad the Board put the member in (ADR-0008), with everyone in it. */
export type MySquad = {
  /** The squad's competition id: it identifies the squad (ADR-0008). */
  id: string
  /** The squad, named by its competition. */
  name: string
  season: string
  /** The ECC team whose weekly practice the squad attends. */
  teamName: string
  captainName: string | null
  viceCaptainName: string | null
  /** The vice-captain leads while the captain is away. */
  isViceCaptainStandingIn: boolean
  /** Captain first, then the vice-captain, then the rest by name. */
  players: SquadMate[]
}

/** The signed-in member as their profile shows them. */
export type Profile = {
  name: string
  email: string
  role: Role
  /**
   * Next season's squads once the Board puts the member in one, else this season's: one of each
   * format at most (a T20 and a 50-over squad); none before the Board picks.
   */
  squads: MySquad[]
  /** The squads the member leads: as captain, or as vice-captain while standing in. */
  captainOfName: string | null
  /** The linked player record's name, or `null` while the account is not linked. */
  playerName: string | null
}
