import type { Role } from '@/features/auth'

/** The signed-in member as their profile shows them. */
export type Profile = {
  name: string
  email: string
  role: Role
  /** This season's squad the member plays in (ADR-0008), or `null` until the Board picks one. */
  squadName: string | null
  /** The squads the member leads: as captain, or as vice-captain while standing in. */
  captainOfName: string | null
  /** The linked player record's name, or `null` while the account is not linked. */
  playerName: string | null
}
