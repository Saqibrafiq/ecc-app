'use server'

import { z } from 'zod'

import { sendDueNotificationsSoon } from '@/features/jobs'
import { BackendError, backendRequest, isAccessError } from '@/shared/backend/client'
import { logError } from '@/shared/lib/log'

import { getDraftProblems } from '../domain/season-squads'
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

/**
 * Creates or updates a competition's season squad (ADR-0008), as the admin. The rules are checked
 * here first and again by the website, which refuses a player already in another squad of the
 * season with the reason; that reason goes back to the Board as it is.
 */
export async function saveSeasonSquadAction(input: unknown): Promise<SaveSeasonSquadResult> {
  const parsed = draftSchema.safeParse(input)
  if (!parsed.success || getDraftProblems(parsed.data).length > 0) return { status: 'invalid' }
  const access = await getBoardAccess()
  if (access.kind !== 'board') return { status: 'unauthorized' }
  const auth = { as: 'member', token: access.actor.token } as const
  const draft = parsed.data
  const body = {
    competition: draft.competitionId,
    team: draft.teamId,
    players: [...new Set(draft.playerIds)],
    captain: draft.captainId,
    viceCaptain: draft.viceCaptainId,
    isViceCaptainStandingIn: draft.isViceCaptainStandingIn,
  }

  try {
    const [existing] = await getSquadDocs(auth, [draft.competitionId])
    await backendRequest({
      method: existing ? 'PATCH' : 'POST',
      path: existing ? `/season-squads/${String(existing.id)}` : '/season-squads',
      auth,
      body,
      schema: z.unknown(),
    })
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
