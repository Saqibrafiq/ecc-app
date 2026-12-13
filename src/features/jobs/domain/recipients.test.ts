import { describe, expect, it } from 'vitest'

import {
  ECC_II,
  MATCH_I,
  MATCH_II,
  member,
  MEMBERS,
  PRACTICE_I,
  PRACTICE_II,
} from '../test-factories'
import { captainsOf, isOwnEvent, practiceCaptainsOf, players, squadOf } from './recipients'

describe('captainsOf', () => {
  it('finds the members who lead any of the squads, each once', () => {
    const both = member(9, 109, '3', { ledSquadIds: ['3', '4'] })

    expect(captainsOf(MEMBERS, ['3']).map((item) => item.userId)).toEqual([1])
    expect(captainsOf([...MEMBERS, both], ['3', '4']).map((item) => item.userId)).toEqual([1, 3, 9])
    expect(captainsOf(MEMBERS, [])).toEqual([])
  })
})

describe('practiceCaptainsOf', () => {
  it("finds the captains of the practice's team only", () => {
    expect(practiceCaptainsOf(MEMBERS, PRACTICE_I).map((item) => item.userId)).toEqual([1])
    expect(practiceCaptainsOf(MEMBERS, PRACTICE_II).map((item) => item.userId)).toEqual([3])
  })

  it("names a captain of both of a team's squads once, and nobody for a team without one", () => {
    const both = { ...member(9, 109, '3'), ledSquadIds: ['3', '30'], ledTeamIds: ['1'] }
    const eccIII = { ...PRACTICE_II, team: { id: '72', name: 'ECC III' } }

    expect(practiceCaptainsOf([both], PRACTICE_I).map((item) => item.userId)).toEqual([9])
    expect(practiceCaptainsOf(MEMBERS, eccIII)).toEqual([])
  })
})

describe('squadOf', () => {
  it("lists a match's squad, and none for an event without one", () => {
    expect(squadOf(MATCH_I)).toEqual(['3'])
    expect(squadOf(PRACTICE_I)).toEqual([])
  })
})

describe('isOwnEvent', () => {
  it("knows the member's squad's match and their team's practice, and nothing else", () => {
    const ali = member(1, 101, '3')

    expect(isOwnEvent(MATCH_I, ali)).toBe(true)
    expect(isOwnEvent(PRACTICE_I, ali)).toBe(true)
    expect(isOwnEvent(MATCH_II, ali)).toBe(false)
    expect(isOwnEvent(PRACTICE_II, ali)).toBe(false)
  })

  it("knows both squads' matches and both teams' practices of a member in a 50-over and a T20 squad", () => {
    const both = member(1, 101, ['3', '4'])

    expect(
      [MATCH_I, PRACTICE_I, MATCH_II, PRACTICE_II].map((event) => isOwnEvent(event, both)),
    ).toEqual([true, true, true, true])
  })

  it("keeps a member's team's practice theirs in a week their squad does not play", () => {
    expect(isOwnEvent(PRACTICE_II, member(3, 103, '4'))).toBe(true)
    expect(isOwnEvent({ ...MATCH_II, team: ECC_II, squad: undefined }, member(3, 103, '4'))).toBe(
      false,
    )
  })

  it('gives a member without a squad nothing to answer', () => {
    const unplaced = member(5, 105, null)

    expect(isOwnEvent(MATCH_I, unplaced)).toBe(false)
    expect(isOwnEvent(PRACTICE_I, unplaced)).toBe(false)
  })
})

describe('players', () => {
  it('keeps the members linked to a player', () => {
    expect(players(MEMBERS).map((item) => item.userId)).toEqual([1, 2, 3, 5, 7])
  })
})
