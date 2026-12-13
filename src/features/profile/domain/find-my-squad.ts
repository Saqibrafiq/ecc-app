import type { MySquad } from '../types'

/**
 * The squad a link asks for, by its competition id; without one, or for a squad the member is not
 * in, their first. `null` only for a member in no squad.
 */
export function findMySquad(squads: readonly MySquad[], squadId: string | null): MySquad | null {
  return squads.find((squad) => squad.id === squadId) ?? squads[0] ?? null
}
