import 'server-only'

import { getCurrentMember, getSessionToken } from '@/features/auth'
import { isBackendConfigured } from '@/shared/backend/client'

import type { MySquad, Profile } from '../types'
import { getBackendProfile } from './backend-profile'

export type ProfileResult =
  { kind: 'profile'; profile: Profile; isPreview: boolean } | { kind: 'signed-out' }

const PREVIEW_SQUAD: MySquad = {
  id: '3',
  name: 'BCV Regionalliga Bayern',
  season: '2026',
  teamName: 'ECC I',
  captainName: 'Saqib Rafiq',
  viceCaptainName: 'Anand Hegde',
  isViceCaptainStandingIn: false,
  // Omar has no playing role recorded yet.
  players: [
    { id: 101, name: 'Saqib Rafiq', role: 'captain', playingRole: 'all-rounder', isSelf: true },
    { id: 102, name: 'Anand Hegde', role: 'vice-captain', playingRole: 'batter', isSelf: false },
    { id: 103, name: 'Ali Shan', role: null, playingRole: 'batter', isSelf: false },
    { id: 104, name: 'Bilal Mir', role: null, playingRole: 'bowler', isSelf: false },
    { id: 105, name: 'Danish Iqbal', role: null, playingRole: 'wicketkeeper', isSelf: false },
    { id: 106, name: 'Hamza Tariq', role: null, playingRole: 'bowler', isSelf: false },
    { id: 107, name: 'Jimmy Joshi', role: null, playingRole: 'all-rounder', isSelf: false },
    { id: 108, name: 'Omar Farooq', role: null, playingRole: null, isSelf: false },
  ],
}

/** The preview's member: the same sample captain as on the other screens. */
const PREVIEW_PROFILE: Profile = {
  name: 'Saqib Rafiq',
  email: 'saqib@example.com',
  role: 'captain',
  squads: [PREVIEW_SQUAD],
  captainOfName: 'BCV Regionalliga Bayern',
  playerName: 'Saqib Rafiq',
}

/** The signed-in member's profile, or the sample member in the preview. */
export async function getMyProfile(): Promise<ProfileResult> {
  if (!isBackendConfigured()) return { kind: 'profile', profile: PREVIEW_PROFILE, isPreview: true }
  const [member, token] = await Promise.all([getCurrentMember(), getSessionToken()])
  if (!member || !token) return { kind: 'signed-out' }
  return { kind: 'profile', profile: await getBackendProfile(member, token), isPreview: false }
}
