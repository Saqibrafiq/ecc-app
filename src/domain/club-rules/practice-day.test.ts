import { describe, expect, it } from 'vitest'

import { toLocalDate as day } from './local-time'
import {
  getDefaultPracticeDay,
  getPracticeDate,
  isPracticeWeek,
  planPractices,
  planWeekPractices,
} from './practice-day'

describe('getPracticeDate', () => {
  it('puts practice on the Wednesday before a Saturday match', () => {
    expect(getPracticeDate(day('2027-05-08'))).toBe('2027-05-05')
  })

  it('puts practice on the Thursday before a Sunday match', () => {
    expect(getPracticeDate(day('2027-05-09'))).toBe('2027-05-06')
  })

  it('creates no practice for a match on a weekday', () => {
    expect(getPracticeDate(day('2027-05-05'))).toBeNull()
  })

  it('stays on the right day in the week the clocks go forward', () => {
    expect(getPracticeDate(day('2027-03-28'))).toBe('2027-03-25')
  })
})

describe('planPractices', () => {
  it('plans one practice per team for its weekend match', () => {
    expect(
      planPractices([
        { id: 'f1', teamId: 'ecc-1', date: day('2027-05-08') },
        { id: 'f2', teamId: 'ecc-2', date: day('2027-05-09') },
      ]),
    ).toEqual([
      { teamId: 'ecc-1', date: '2027-05-05', fixtureId: 'f1' },
      { teamId: 'ecc-2', date: '2027-05-06', fixtureId: 'f2' },
    ])
  })

  it('plans a single practice, before the first match, for a team playing Saturday and Sunday', () => {
    expect(
      planPractices([
        { id: 'sun', teamId: 'ecc-1', date: day('2027-05-09') },
        { id: 'sat', teamId: 'ecc-1', date: day('2027-05-08') },
      ]),
    ).toEqual([{ teamId: 'ecc-1', date: '2027-05-05', fixtureId: 'sat' }])
  })

  it('plans a practice in each week a team plays at the weekend', () => {
    expect(
      planPractices([
        { id: 'w1', teamId: 'ecc-1', date: day('2027-05-08') },
        { id: 'w2', teamId: 'ecc-1', date: day('2027-05-15') },
      ]).map((practice) => practice.date),
    ).toEqual(['2027-05-05', '2027-05-12'])
  })

  it('plans nothing for weekday matches or no matches', () => {
    expect(planPractices([{ id: 'f', teamId: 'ecc-1', date: day('2027-05-05') }])).toEqual([])
    expect(planPractices([])).toEqual([])
  })
})

describe('getDefaultPracticeDay', () => {
  it('gives ECC I Wednesday and ECC II Thursday, and other teams no day', () => {
    expect(getDefaultPracticeDay('ECC I')).toBe('wednesday')
    expect(getDefaultPracticeDay('ECC II')).toBe('thursday')
    expect(getDefaultPracticeDay('ECC III')).toBeNull()
  })
})

describe('isPracticeWeek', () => {
  it('starts in the week of 1 April, even when that week begins in March', () => {
    expect(isPracticeWeek(day('2027-03-29'), day('2027-05-08'))).toBe(true)
    expect(isPracticeWeek(day('2027-03-22'), day('2027-05-08'))).toBe(false)
  })

  it('ends once the season has no fixture left', () => {
    expect(isPracticeWeek(day('2027-09-13'), day('2027-09-19'))).toBe(true)
    expect(isPracticeWeek(day('2027-09-20'), null)).toBe(false)
  })

  it("does not count next season's first fixture", () => {
    expect(isPracticeWeek(day('2027-10-04'), day('2028-05-06'))).toBe(false)
  })
})

describe('planWeekPractices', () => {
  const monday = day('2027-05-03')
  const teams = [
    { id: 'ecc-1', defaultDay: 'wednesday' as const },
    { id: 'ecc-2', defaultDay: 'thursday' as const },
  ]

  it("puts a team's practice before its weekend match", () => {
    expect(
      planWeekPractices(monday, teams, [
        { id: 'f1', teamId: 'ecc-1', date: day('2027-05-09') },
        { id: 'f2', teamId: 'ecc-2', date: day('2027-05-08') },
      ]),
    ).toEqual([
      { teamId: 'ecc-1', date: '2027-05-06', fixtureId: 'f1' },
      { teamId: 'ecc-2', date: '2027-05-05', fixtureId: 'f2' },
    ])
  })

  it('keeps each team to its default day in a week without a weekend match', () => {
    expect(
      planWeekPractices(monday, teams, [{ id: 'f', teamId: 'ecc-1', date: day('2027-05-05') }]),
    ).toEqual([
      { teamId: 'ecc-1', date: '2027-05-05', fixtureId: null },
      { teamId: 'ecc-2', date: '2027-05-06', fixtureId: null },
    ])
  })

  it("ignores other weeks' matches, and plans nothing for a team without a default day", () => {
    expect(
      planWeekPractices(
        monday,
        [{ id: 'ecc-3', defaultDay: null }],
        [{ id: 'f', teamId: 'ecc-3', date: day('2027-05-15') }],
      ),
    ).toEqual([])
  })
})
