import type { SeasonSquadsOverview } from '../types'

const ECC_I = 1
const ECC_II = 14

const NAMES = [
  'Abid Hussain',
  'Ali Shan',
  'Anand Hegde',
  'Bilal Mir',
  'Danish Iqbal',
  'Faisal Khan',
  'Hamza Tariq',
  'Imran Qureshi',
  'Jimmy Joshi',
  'Karthik Rao',
  'Manikandan Raju',
  'Naveed Ahmed',
  'Omar Farooq',
  'Pranav Shah',
  'Rahul Menon',
  'Saqib Rafiq',
  'Usman Zafar',
  'Vikram Nair',
]

/** The sample players, ids from 101 in name order. */
const PLAYERS = NAMES.map((name, index) => ({ id: 101 + index, name }))
const idOf = (name: string) => PLAYERS.find((player) => player.name === name)?.id ?? 0

/**
 * Sample season squads for the preview (ADR-0008): the Board midway through March. ECC I's league
 * squad is complete, its T20 squad lacks a captain, ECC II's league squad has a stand-in, and the
 * T20 Verbandsliga squad is not created yet.
 */
export function getSampleSeasonSquads(): SeasonSquadsOverview {
  return {
    season: '2027',
    teams: [
      { id: ECC_I, name: 'ECC I' },
      { id: ECC_II, name: 'ECC II' },
    ],
    players: PLAYERS,
    squads: [
      {
        competitionId: 2,
        format: 'one-day',
        competitionName: 'DCB-Bundesliga Südost',
        isCreated: true,
        teamId: ECC_I,
        playerIds: ['Ali Shan', 'Anand Hegde', 'Saqib Rafiq', 'Bilal Mir', 'Omar Farooq'].map(idOf),
        captainId: idOf('Ali Shan'),
        viceCaptainId: idOf('Anand Hegde'),
        isViceCaptainStandingIn: false,
      },
      {
        competitionId: 1,
        format: 't20',
        competitionName: 'BCV T20 Regionalliga Bayern',
        isCreated: true,
        teamId: ECC_I,
        playerIds: ['Karthik Rao', 'Pranav Shah', 'Rahul Menon'].map(idOf),
        captainId: null,
        viceCaptainId: idOf('Rahul Menon'),
        isViceCaptainStandingIn: false,
      },
      {
        competitionId: 3,
        format: 'one-day',
        competitionName: 'BCV Regionalliga Bayern',
        isCreated: true,
        teamId: ECC_II,
        playerIds: ['Abid Hussain', 'Danish Iqbal', 'Faisal Khan', 'Hamza Tariq'].map(idOf),
        captainId: idOf('Abid Hussain'),
        viceCaptainId: idOf('Danish Iqbal'),
        isViceCaptainStandingIn: true,
      },
      {
        competitionId: 4,
        format: 't20',
        competitionName: 'BCV T20 1. Verbandsliga',
        isCreated: false,
        teamId: null,
        playerIds: [],
        captainId: null,
        viceCaptainId: null,
        isViceCaptainStandingIn: false,
      },
    ],
  }
}
