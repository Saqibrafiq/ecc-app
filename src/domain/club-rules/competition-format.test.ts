import { describe, expect, it } from 'vitest'

import { getCompetitionFormat, T20_MAX_OVERS } from './competition-format'

describe('getCompetitionFormat', () => {
  it('counts a competition of up to 20 overs an innings as T20', () => {
    expect(getCompetitionFormat(10)).toBe('t20')
    expect(getCompetitionFormat(T20_MAX_OVERS)).toBe('t20')
  })

  it('counts a longer competition as one-day', () => {
    expect(getCompetitionFormat(T20_MAX_OVERS + 1)).toBe('one-day')
    expect(getCompetitionFormat(50)).toBe('one-day')
  })
})
