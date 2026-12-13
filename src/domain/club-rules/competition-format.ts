/** Up to 20 overs an innings is a T20 competition; more is a one-day (50-over) one. */
export const T20_MAX_OVERS = 20

/** A competition's format. A player is in one season squad of each format at most (R-9). */
export type CompetitionFormat = 't20' | 'one-day'

/**
 * A competition's format, by its scheduled overs an innings (R-9, ADR-0008). The website derives
 * it the same way, so the Board's editor and the backend agree on which squads may share a player.
 */
export function getCompetitionFormat(maxOvers: number): CompetitionFormat {
  return maxOvers <= T20_MAX_OVERS ? 't20' : 'one-day'
}
