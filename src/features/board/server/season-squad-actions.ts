'use server'

import { z } from 'zod'

import { sendDueNotificationsSoon } from '@/features/jobs'
import {
  type BackendAuth,
  BackendError,
  backendRequest,
  isAccessError,
} from '@/shared/backend/client'
import { logError } from '@/shared/lib/log'

import { getDraftProblems, type SeasonSquadDraft } from '../domain/season-squads'
import type { SaveSeasonSquadResult } from '../types'
import { getSquadDocs } from './backend-season-squads'
import { getBoardAccess } from './board-access'

const HTTP_BAD_REQUEST = 400
const id = z.number().int().positive()

const draftSchema = z.object({
  competitionId: id,
  teamId: id.nullable(),
  playerIds: z.array(id).max(100),
  captainId: id.nullable(),
  viceCaptainId: id.nullable(),
  isViceCaptainStandingIn: z.boolean(),
})

/** The stored squad of the competition, if there is one. */
async function findSquadId(auth: BackendAuth, competitionId: number): Promise<number | null> {
  const [existing] = await getSquadDocs(auth, [competitionId])
  return existing?.id ?? null
}

/** Removes the competition's squad: one without players does not exist (ADR-0008). Idempotent. */
async function removeSquad(auth: BackendAuth, competitionId: number) {
  const squadId = await findSquadId(auth, competitionId)
  if (squadId === null) return
  await backendRequest({
    method: 'DELETE',
    path: `/season-squads/${String(squadId)}`,
    auth,
    schema: z.unknown(),
  })
}

/** Creates the competition's squad, or updates the one stored. */
async function writeSquad(auth: BackendAuth, draft: SeasonSquadDraft) {
  const squadId = await findSquadId(auth, draft.competitionId)
  await backendRequest({
    method: squadId === null ? 'POST' : 'PATCH',
    path: squadId === null ? '/season-squads' : `/season-squads/${String(squadId)}`,
    auth,
    body: {
      competition: draft.competitionId,
      team: draft.teamId,
      players: [...new Set(draft.playerIds)],
      captain: draft.captainId,
      viceCaptain: draft.viceCaptainId,
      isViceCaptainStandingIn: draft.isViceCaptainStandingIn,
    },
    schema: z.unknown(),
  })
}

/**
 * Creates, updates or removes a competition's season squad (ADR-0008), as the admin. A squad saved
 * without players is removed, so the competition is back to "not created". The rules are checked
 * here first and again by the website, which refuses a player already in another squad of the
 * season and format with the reason; that reason goes back to the Board as it is.
 */
export async function saveSeasonSquadAction(input: unknown): Promise<SaveSeasonSquadResult> {
  const parsed = draftSchema.safeParse(input)
  if (!parsed.success) return { status: 'invalid' }
  const draft = parsed.data
  const isRemoval = draft.playerIds.length === 0
  if (!isRemoval && getDraftProblems(draft).length > 0) return { status: 'invalid' }
  const access = await getBoardAccess()
  if (access.kind !== 'board') return { status: 'unauthorized' }
  const auth = { as: 'member', token: access.actor.token } as const

  try {
    if (isRemoval) {
      await removeSquad(auth, draft.competitionId)
      return { status: 'removed' }
    }
    await writeSquad(auth, draft)
    // A player put in the squad hears about it now, not at the next hourly tick.
    sendDueNotificationsSoon()
    return { status: 'saved' }
  } catch (error) {
    if (isAccessError(error)) return { status: 'unauthorized' }
    if (error instanceof BackendError && error.status === HTTP_BAD_REQUEST) {
      return { status: 'refused', reason: error.message }
    }
    logError('Saving a season squad failed', error)
    return { status: 'error' }
  }
}
