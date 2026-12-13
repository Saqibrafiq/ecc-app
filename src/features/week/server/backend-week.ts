import 'server-only'

import { addDays, getLocalDate, getSeasonStart, startOfWeek } from '@/domain/club-rules'
import type { BackendAuth } from '@/shared/backend/client'

import { buildWeek } from '../domain/build-week'
import type { MyWeek, ScheduledEvent } from '../types'
import { getClubSchedule, getSeasonPractices } from './club-schedule'
import { getPracticeTeam, toPracticeEvent } from './map-backend'
import {
  getAnswers,
  getAttendedPracticeIds,
  getMatchSquads,
  getNextMatch,
  getOwnSquads,
  type MemberRef,
} from './member-data'
import { getSeason } from './season-squads'

const DAYS_PER_WEEK = 7

export type BackendWeek =
  { kind: 'week'; week: MyWeek; nextMatch: ScheduledEvent | null } | { kind: 'no-squad' }

/**
 * The signed-in member's week from the club's backend: real fixtures, the teams' practices,
 * the member's answers and attendance (ADR-0002). The season starts on 1 January of the year.
 */
export async function getBackendWeek(member: MemberRef, now: Date): Promise<BackendWeek> {
  const auth: BackendAuth = { as: 'member', token: member.token }
  const today = getLocalDate(now)
  const ownSquads = await getOwnSquads(member, getSeason(today))
  if (ownSquads.length === 0) return { kind: 'no-squad' }
  const ownSquadIds = ownSquads.map((entry) => entry.squad.id)

  const monday = startOfWeek(today)
  const nextMonday = addDays(monday, DAYS_PER_WEEK)
  const seasonStart = getSeasonStart(today)

  const [schedule, answers, practices, attended, nextMatch] = await Promise.all([
    getClubSchedule(auth, monday),
    getAnswers(member),
    getSeasonPractices(auth, seasonStart),
    getAttendedPracticeIds(member),
    getNextMatch(auth, nextMonday, ownSquadIds),
  ])
  const { teams, matches, practices: practiceDocs } = schedule
  const squads = await getMatchSquads(member, matches)

  const practiceEvents = practiceDocs
    .filter((doc) => doc.isCancelled !== true)
    .map((doc) => toPracticeEvent(doc, getPracticeTeam(doc, teams)))
  const events = [
    ...matches.map((match) => ({ ...match, deadlineDay: squads.get(match.id)?.deadlineDay })),
    ...practiceEvents,
  ]

  return {
    kind: 'week',
    week: buildWeek({
      now,
      ownSquads: ownSquads.map((entry) => entry.squad),
      ownTeamIds: [...new Set(ownSquads.map((entry) => entry.team.id))],
      events,
      answers,
      practices,
      attendedPracticeIds: attended,
      seasonStart,
      announcements: new Map(
        [...squads].flatMap(([eventId, squad]) =>
          squad.announcement ? [[eventId, squad.announcement] as const] : [],
        ),
      ),
    }),
    nextMatch,
  }
}
