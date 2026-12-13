import 'server-only'

import { z } from 'zod'

import {
  getAvailabilityDeadline,
  getLocalDate,
  getSeasonStart,
  type LocalDate,
} from '@/domain/club-rules'
import {
  fixtureDocSchema,
  getAnswers,
  getAttendedPracticeIds,
  getMatchSquads,
  getOwnSquads,
  getSeason,
  getSeasonPractices,
  leadsSquad,
  type MemberRef,
  type ScheduledEvent,
  toLocalDay,
  toMatchEvent,
} from '@/features/week'
import { type BackendAuth, backendRequest } from '@/shared/backend/client'
import { dayStart, toQuery } from '@/shared/backend/query'
import { listOf, relationIdSchema } from '@/shared/backend/schemas'

import { buildLedger } from '../domain/build-ledger'
import type { AttendanceLedger, CorrectionStatus } from '../types'

export type BackendLedger = { kind: 'ledger'; ledger: AttendanceLedger } | { kind: 'no-squad' }

const correctionSchema = z.object({
  practice: relationIdSchema,
  status: z.enum(['requested', 'accepted', 'declined']),
})

function nextSeasonStart(seasonStart: LocalDate): LocalDate {
  return `${String(Number(seasonStart.slice(0, 4)) + 1)}-01-01` as LocalDate
}

/** The squads' matches this season, past and to come: their competitions' fixtures. */
async function getSeasonMatches(
  auth: BackendAuth,
  squadIds: readonly string[],
  seasonStart: LocalDate,
) {
  const { docs } = await backendRequest({
    path: `/fixtures${toQuery({
      'where[date][greater_than_equal]': dayStart(seasonStart),
      'where[date][less_than]': dayStart(nextSeasonStart(seasonStart)),
      'where[competition][in]': squadIds.join(','),
      depth: '1',
      sort: 'date',
    })}`,
    auth,
    schema: listOf(fixtureDocSchema),
  })
  return docs.map(toMatchEvent).filter((event): event is ScheduledEvent => event !== null)
}

const settingsSchema = z.object({ targetsStartOn: z.string().nullish() })

/** The day the availability targets start counting, as the Board set it (or `null`). */
async function getTargetsStartOn(auth: BackendAuth): Promise<LocalDate | null> {
  const settings = await backendRequest({
    path: '/globals/members-app-settings?depth=0',
    auth,
    schema: settingsSchema,
  })
  return settings.targetsStartOn ? toLocalDay(settings.targetsStartOn) : null
}

/** The member's correction requests by the app's practice id. */
export async function getCorrections(member: MemberRef): Promise<Map<string, CorrectionStatus>> {
  const { docs } = await backendRequest({
    path: `/attendance-corrections${toQuery({
      'where[player][equals]': String(member.playerId),
      depth: '0',
    })}`,
    auth: { as: 'member', token: member.token },
    schema: listOf(correctionSchema),
  })
  return new Map(docs.map((doc) => [`practice-${String(doc.practice)}`, doc.status]))
}

/** The member's season, read as the member: practices, attendance, requests and answers. */
export async function getBackendLedger(member: MemberRef, now: Date): Promise<BackendLedger> {
  const auth: BackendAuth = { as: 'member', token: member.token }
  const today = getLocalDate(now)
  const own = await getOwnSquads(member, getSeason(today))
  if (own.length === 0) return { kind: 'no-squad' }
  // Captaincy comes from the season squads, never from the account (ADR-0008).
  const ledSquadIds = new Set(
    own.filter((entry) => leadsSquad(entry, member.playerId)).map((entry) => entry.squad.id),
  )

  const seasonStart = getSeasonStart(today)
  const [practices, attended, corrections, matches, answers, targetsStartOn] = await Promise.all([
    getSeasonPractices(auth, seasonStart),
    getAttendedPracticeIds(member),
    getCorrections(member),
    getSeasonMatches(
      auth,
      own.map((entry) => entry.squad.id),
      seasonStart,
    ),
    getAnswers(member),
    getTargetsStartOn(auth),
  ])
  const squads = await getMatchSquads(member, matches)

  return {
    kind: 'ledger',
    ledger: buildLedger({
      squads: own.map((entry) => entry.squad),
      teamIds: [...new Set(own.map((entry) => entry.team.id))],
      now,
      today,
      seasonStart,
      practices,
      attendedPracticeIds: attended,
      corrections,
      matches: matches.map((match) => ({
        date: match.date,
        isHome: match.isHome === true,
        closesAt: getAvailabilityDeadline(match.date, squads.get(match.id)?.deadlineDay),
        answer: answers[match.id]?.answer ?? null,
        isLedSquad: match.squad !== undefined && ledSquadIds.has(match.squad.id),
      })),
      isCaptain: ledSquadIds.size > 0,
      targetsStartOn,
    }),
  }
}
