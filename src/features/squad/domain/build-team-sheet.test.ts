import { describe, expect, it } from 'vitest'

import { buildTeamSheet } from './build-team-sheet'

const PLAYERS = new Map([
  ['1', { name: 'Saqib Rafiq', playingRole: 'all-rounder' as const }],
  ['2', { name: 'Ali Shaan', playingRole: 'wicketkeeper' as const }],
  ['3', { name: 'Bilal Mir', playingRole: null }],
])

describe('buildTeamSheet', () => {
  it('lists the squad in sheet order with names and roles, marking the member looking at it', () => {
    const sheet = buildTeamSheet(
      [
        { playerId: '3', role: 'twelfth' },
        { playerId: '2', role: 'playing' },
        { playerId: '1', role: 'playing' },
      ],
      PLAYERS,
      '1',
    )

    expect(sheet).toEqual([
      {
        playerId: '2',
        name: 'Ali Shaan',
        role: 'playing',
        playingRole: 'wicketkeeper',
        isViewer: false,
      },
      {
        playerId: '1',
        name: 'Saqib Rafiq',
        role: 'playing',
        playingRole: 'all-rounder',
        isViewer: true,
      },
      { playerId: '3', name: 'Bilal Mir', role: 'twelfth', playingRole: null, isViewer: false },
    ])
  })

  it('keeps a player the website no longer knows in place, and marks nobody without a player', () => {
    expect(buildTeamSheet([{ playerId: '9', role: 'reserve' }], PLAYERS, null)).toEqual([
      { playerId: '9', name: '', role: 'reserve', playingRole: null, isViewer: false },
    ])
  })
})
