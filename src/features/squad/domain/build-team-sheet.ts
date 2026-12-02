import { orderSquad, type SquadPick } from '@/domain/club-rules'
import type { PlayingRole } from '@/shared/ui/role-icon'

import type { SheetPlayer } from '../types'

/** What the website tells about a picked player. */
export type SheetPlayerInfo = { name: string; playingRole: PlayingRole | null }

/**
 * The announced squad in sheet order (R-17) with each player's name and role, marking the member
 * looking at it. A player the backend no longer knows keeps their place, unnamed.
 */
export function buildTeamSheet(
  picks: readonly SquadPick[],
  players: ReadonlyMap<string, SheetPlayerInfo>,
  viewerPlayerId: string | null,
): SheetPlayer[] {
  return orderSquad(picks).map((pick) => ({
    playerId: pick.playerId,
    name: players.get(pick.playerId)?.name ?? '',
    role: pick.role,
    playingRole: players.get(pick.playerId)?.playingRole ?? null,
    isViewer: pick.playerId === viewerPlayerId,
  }))
}
