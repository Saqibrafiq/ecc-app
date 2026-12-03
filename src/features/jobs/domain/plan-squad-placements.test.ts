import { describe, expect, it, vi } from 'vitest'

import { tickInput } from '../test-factories'
import type { SeasonSquadPlacement } from '../types'

vi.mock('server-only', () => ({}))

const { planSquadPlacements } = await import('./plan-squad-placements')

const LEAGUE: SeasonSquadPlacement = {
  squadId: '9',
  name: 'BCV Regionalliga Bayern',
  season: '2026',
  playerIds: [101, 102, 1003],
}
const NEXT_T20: SeasonSquadPlacement = {
  squadId: '12',
  name: 'BCV T20 1. Verbandsliga',
  season: '2027',
  playerIds: [103],
}

describe('planSquadPlacements (ADR-0008)', () => {
  it('tells each member with an account which squad the Board put them in', () => {
    expect(planSquadPlacements(tickInput({ seasonSquads: [LEAGUE] }))).toEqual([
      { kind: 'squad-placement', key: 'squad-placement:9:1', userId: 1, squad: LEAGUE },
      { kind: 'squad-placement', key: 'squad-placement:9:2', userId: 2, squad: LEAGUE },
    ])
  })

  it("also tells them about next season's squads, once per squad", () => {
    const due = planSquadPlacements(tickInput({ seasonSquads: [LEAGUE, NEXT_T20] }))

    expect(due.map((item) => item.key)).toEqual([
      'squad-placement:9:1',
      'squad-placement:9:2',
      'squad-placement:12:3',
    ])
  })

  it('tells nobody when no squad is set up', () => {
    expect(planSquadPlacements(tickInput())).toEqual([])
  })
})
