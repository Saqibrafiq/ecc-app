import type { DueNotification, TickInput } from '../types'
import { players } from './recipients'

/**
 * ADR-0008: a player the Board puts in a season squad learns which one, once per squad; also for
 * next season, which the Board sets up in winter. A player moved to another squad hears again; one
 * taken out of a squad hears nothing.
 */
export function planSquadPlacements(input: TickInput): DueNotification[] {
  return players(input.members).flatMap((member) =>
    input.seasonSquads
      .filter((squad) => squad.playerIds.includes(member.playerId))
      .map((squad): DueNotification => ({
        kind: 'squad-placement',
        key: `squad-placement:${squad.squadId}:${String(member.userId)}`,
        userId: member.userId,
        squad,
      })),
  )
}
