import { describe, expect, it } from 'vitest'

import {
  addPlayer,
  findOtherSquad,
  getDraftProblems,
  getSaveAction,
  getPlanningSeason,
  getSquadWarnings,
  getUnplacedPlayerIds,
  removePlayer,
  type SeasonSquadDraft,
  setLeader,
} from './season-squads'

const draft = (overrides: Partial<SeasonSquadDraft> = {}): SeasonSquadDraft => ({
  competitionId: 3,
  teamId: 1,
  playerIds: [114, 115, 116],
  captainId: 114,
  viceCaptainId: 115,
  isViceCaptainStandingIn: false,
  ...overrides,
})

describe('getDraftProblems', () => {
  it('accepts a squad with its team, captain and vice-captain among its players', () => {
    expect(getDraftProblems(draft())).toEqual([])
    expect(getDraftProblems(draft({ captainId: null, viceCaptainId: null }))).toEqual([])
  })

  it('names every reason a squad would be refused', () => {
    expect(
      getDraftProblems(draft({ teamId: null, captainId: 7, viceCaptainId: 8, playerIds: [114] })),
    ).toEqual(['no-team', 'captain-not-in-squad', 'vice-not-in-squad'])
    expect(getDraftProblems(draft({ viceCaptainId: 114 }))).toEqual(['same-captain-and-vice'])
    expect(getDraftProblems(draft({ viceCaptainId: null, isViceCaptainStandingIn: true }))).toEqual(
      ['standing-in-without-vice'],
    )
  })
})

describe('getDraftProblems for a new squad', () => {
  it('needs a player: an empty squad would only be removed again', () => {
    const empty = draft({ playerIds: [], captainId: null, viceCaptainId: null })

    expect(getDraftProblems(empty, { isNew: true })).toEqual(['no-players'])
    expect(getDraftProblems(empty)).toEqual([])
    expect(getDraftProblems(draft(), { isNew: true })).toEqual([])
  })
})

describe('getSaveAction', () => {
  it('creates a new squad, saves a stored one, and removes a stored one without players', () => {
    const empty = draft({ playerIds: [], captainId: null, viceCaptainId: null })

    expect(getSaveAction(draft(), false)).toBe('create')
    expect(getSaveAction(empty, false)).toBe('create')
    expect(getSaveAction(draft(), true)).toBe('save')
    expect(getSaveAction(empty, true)).toBe('remove')
  })
})

describe('addPlayer and removePlayer', () => {
  it('adds a player once', () => {
    expect(addPlayer(draft(), 117).playerIds).toEqual([114, 115, 116, 117])
    expect(addPlayer(draft(), 114).playerIds).toEqual([114, 115, 116])
  })

  it('takes the role, and the standing in, with a leader who leaves the squad', () => {
    expect(removePlayer(draft(), 114)).toMatchObject({ playerIds: [115, 116], captainId: null })
    expect(removePlayer(draft({ isViceCaptainStandingIn: true }), 115)).toMatchObject({
      viceCaptainId: null,
      isViceCaptainStandingIn: false,
    })
  })

  it('keeps the leaders when another player leaves', () => {
    expect(removePlayer(draft({ isViceCaptainStandingIn: true }), 116)).toMatchObject({
      captainId: 114,
      viceCaptainId: 115,
      isViceCaptainStandingIn: true,
    })
  })
})

describe('setLeader', () => {
  it('names a captain, and clears the vice-captaincy of a vice-captain made captain', () => {
    expect(setLeader(draft(), 'captain', 116)).toMatchObject({ captainId: 116, viceCaptainId: 115 })
    expect(setLeader(draft({ isViceCaptainStandingIn: true }), 'captain', 115)).toMatchObject({
      captainId: 115,
      viceCaptainId: null,
      isViceCaptainStandingIn: false,
    })
    expect(setLeader(draft(), 'captain', null)).toMatchObject({
      captainId: null,
      viceCaptainId: 115,
    })
  })

  it('names a vice-captain, clearing the captaincy of a captain made vice', () => {
    expect(setLeader(draft({ isViceCaptainStandingIn: true }), 'viceCaptain', 116)).toMatchObject({
      captainId: 114,
      viceCaptainId: 116,
      isViceCaptainStandingIn: true,
    })
    expect(setLeader(draft(), 'viceCaptain', 114)).toMatchObject({
      captainId: null,
      viceCaptainId: 114,
    })
    expect(setLeader(draft({ isViceCaptainStandingIn: true }), 'viceCaptain', null)).toMatchObject({
      viceCaptainId: null,
      isViceCaptainStandingIn: false,
    })
  })
})

describe('findOtherSquad and getUnplacedPlayerIds', () => {
  /** Two 50-over squads (3 and 4) and a T20 one (1). */
  const squads = [
    { ...draft(), format: 'one-day' as const },
    { ...draft({ competitionId: 4, playerIds: [113, 7] }), format: 'one-day' as const },
    { ...draft({ competitionId: 1, playerIds: [120] }), format: 't20' as const },
  ]

  it('names the other squad of the same format a player is in, not the one being edited', () => {
    expect(findOtherSquad(squads, 113, 3)).toBe(4)
    expect(findOtherSquad(squads, 114, 3)).toBeNull()
    expect(findOtherSquad(squads, 11, 3)).toBeNull()
  })

  it('lets a player of a 50-over squad join a T20 squad, and the other way round', () => {
    expect(findOtherSquad(squads, 113, 1)).toBeNull()
    expect(findOtherSquad(squads, 120, 3)).toBeNull()
  })

  it('lists the players in no squad of the season', () => {
    expect(getUnplacedPlayerIds([7, 11, 114, 128], squads)).toEqual([11, 128])
  })
})

describe('getSquadWarnings', () => {
  it('warns of a squad not created yet, and of anything a created one lacks', () => {
    expect(getSquadWarnings({ ...draft(), isCreated: false })).toEqual(['not-created'])
    expect(
      getSquadWarnings({
        ...draft({ playerIds: [], captainId: null, viceCaptainId: null }),
        isCreated: true,
      }),
    ).toEqual(['no-players', 'no-captain', 'no-vice-captain'])
    expect(getSquadWarnings({ ...draft(), isCreated: true })).toEqual([])
  })
})

describe('getPlanningSeason', () => {
  it("plans next season once its competitions exist, else this one's", () => {
    expect(getPlanningSeason(2026, ['2026', '2027'])).toBe('2027')
    expect(getPlanningSeason(2026, ['2026'])).toBe('2026')
  })
})
