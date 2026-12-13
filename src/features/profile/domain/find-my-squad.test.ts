import { describe, expect, it } from 'vitest'

import type { MySquad } from '../types'
import { findMySquad } from './find-my-squad'

const squad = (id: string, name: string): MySquad => ({
  id,
  name,
  season: '2027',
  teamName: 'ECC I',
  captainName: null,
  viceCaptainName: null,
  isViceCaptainStandingIn: false,
  players: [],
})
const LEAGUE = squad('3', 'BCV Regionalliga Bayern')
const T20 = squad('4', 'BCV T20 1. Verbandsliga')

describe('findMySquad', () => {
  it('finds the squad a link asks for', () => {
    expect(findMySquad([LEAGUE, T20], '4')).toBe(T20)
  })

  it("falls back to the member's first squad without one, or for another squad", () => {
    expect(findMySquad([LEAGUE, T20], null)).toBe(LEAGUE)
    expect(findMySquad([LEAGUE, T20], '9')).toBe(LEAGUE)
  })

  it('finds nothing for a member in no squad', () => {
    expect(findMySquad([], '4')).toBeNull()
  })
})
