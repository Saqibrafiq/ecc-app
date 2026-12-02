import { describe, expect, it } from 'vitest'

import { toLocalDate as day } from '@/domain/club-rules'

import type { JobMember } from '../types'
import { MATCH_I, MATCH_II, MEMBERS, PRACTICE_I, PRACTICE_II } from '../test-factories'
import { captainsOf, getPreparedSquadIds, isSquadEvent, players, squadOf } from './recipients'

const EVENTS = [MATCH_I, PRACTICE_I, MATCH_II, PRACTICE_II]

describe('captainsOf', () => {
  it('finds the members who lead any of the squads, each once', () => {
    const both: JobMember = {
      userId: 9,
      playerId: 109,
      squadId: '3',
      ledSquadIds: ['3', '4'],
      isBoard: false,
    }

    expect(captainsOf(MEMBERS, ['3']).map((member) => member.userId)).toEqual([1])
    expect(captainsOf([...MEMBERS, both], ['3', '4']).map((member) => member.userId)).toEqual([
      1, 3, 9,
    ])
    expect(captainsOf(MEMBERS, [])).toEqual([])
  })
})

describe('squadOf', () => {
  it("lists a match's squad, and none for an event without one", () => {
    expect(squadOf(MATCH_I)).toEqual(['3'])
    expect(squadOf(PRACTICE_I)).toEqual([])
  })
})

describe('getPreparedSquadIds', () => {
  it('links a practice to the squads whose weekend match it comes before (R-1)', () => {
    expect(getPreparedSquadIds(EVENTS, PRACTICE_I)).toEqual(['3'])
    expect(getPreparedSquadIds(EVENTS, PRACTICE_II)).toEqual(['4'])
  })

  it('names each squad once, and none when the practice prepares no match', () => {
    const doubleHeader = { ...MATCH_I, id: 'fixture-62' }
    const tuesday = { ...PRACTICE_I, id: 'practice-9', date: day('2026-11-10') }

    expect(getPreparedSquadIds([...EVENTS, doubleHeader], PRACTICE_I)).toEqual(['3'])
    expect(getPreparedSquadIds(EVENTS, tuesday)).toEqual([])
  })
})

describe('isSquadEvent', () => {
  it("knows the squad's match and the practice that prepares it, and nothing else", () => {
    expect(isSquadEvent(EVENTS, MATCH_I, '3')).toBe(true)
    expect(isSquadEvent(EVENTS, PRACTICE_I, '3')).toBe(true)
    expect(isSquadEvent(EVENTS, MATCH_II, '3')).toBe(false)
    expect(isSquadEvent(EVENTS, PRACTICE_II, '3')).toBe(false)
  })
})

describe('players', () => {
  it('keeps the members linked to a player', () => {
    expect(players(MEMBERS).map((member) => member.userId)).toEqual([1, 2, 3, 5, 7])
  })
})
