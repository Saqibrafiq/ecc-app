import 'server-only'

import { z } from 'zod'

import {
  addDays,
  type DeadlineDay,
  DEFAULT_DEADLINE_DAY,
  getCarryOvers,
  getCountingPracticeIds,
  getLocalDate,
  getSeasonStart,
  type LocalDate,
  type SquadPick,
  startOfWeek,
} from '@/domain/club-rules'
import {
  type Answer,
  fixtureDocSchema,
  getClubSchedule,
  getClubTeams,
  getMatches,
  getSeasonPractices,
  practiceDocSchema,
  toLocalDay,
  toMatchEvent,
  toPracticeEvent,
  type ScheduledEvent,
} from '@/features/week'
import { type BackendAuth, BackendError, backendRequest } from '@/shared/backend/client'
import { dayStart, toQuery } from '@/shared/backend/query'
import { listOf, relationIdSchema } from '@/shared/backend/schemas'
import { PLAYING_ROLES, type PlayingRole } from '@/shared/ui/role-icon'

import type { AttendanceRecord } from '../domain/check-in'
import { buildCandidates, isFirstTeam } from '../domain/selection'
import type { CheckIn, SquadSelection, SquadStatus, TeamCorrection, TeamWeek } from '../types'
import { canManageTeam, type TeamActor } from './team-access'

const DAYS_PER_WEEK = 7
const NOT_FOUND = 404

const squadStatusSchema = z.enum(['open', 'submitted', 'approved', 'returned'])
const squadDocSchema = z.object({
  id: z.number(),
  fixture: relationIdSchema,
  status: squadStatusSchema,
  picks: z
    .array(z.object({ player: relationIdSchema, role: z.enum(['playing', 'twelfth', 'reserve']) }))
    .nullish(),
  noShows: z.array(relationIdSchema).nullish(),
  noShowsRecordedAt: z.string().nullish(),
  exceptions: z.array(relationIdSchema).nullish(),
  note: z.string().nullish(),
  deadlineDay: z.enum(['tuesday', 'wednesday', 'thursday']).nullish(),
})
type SquadDoc = z.infer<typeof squadDocSchema>

const playerDocSchema = z.object({
  id: z.number(),
  name: z.string(),
  isEcc1Eligible: z.boolean().nullish(),
  playingRole: z.enum(PLAYING_ROLES).nullish(),
})

const authOf = (actor: TeamActor): BackendAuth => ({ as: 'member', token: actor.token })
const unnamedTeam = (teamId: number) => ({ id: String(teamId), name: '' })
const fixtureNumber = (eventId: string) => Number(eventId.replace('fixture-', ''))
const ids = (values: readonly number[] | null | undefined) => (values ?? []).map(String)

function toPicks(doc: SquadDoc): SquadPick[] {
  return (doc.picks ?? []).map((pick) => ({ playerId: String(pick.player), role: pick.role }))
}

function isNotFound(error: unknown): boolean {
  return error instanceof BackendError && error.status === NOT_FOUND
}

/** A document by id, or `null` if the backend has none. */
async function findById<T>(load: () => Promise<T>): Promise<T | null> {
  try {
    return await load()
  } catch (error) {
    if (isNotFound(error)) return null
    throw error
  }
}

/** The team's squad players, plus anyone else the screen must name (walk-ins, carry-overs). */
async function getPlayers(auth: BackendAuth, teamId: number, extraIds: readonly string[]) {
  const params: Record<string, string> =
    extraIds.length === 0
      ? { 'where[squadTeam][equals]': String(teamId) }
      : {
          'where[or][0][squadTeam][equals]': String(teamId),
          'where[or][1][id][in]': extraIds.join(','),
        }
  const { docs } = await backendRequest({
    path: `/players${toQuery({ ...params, depth: '0', sort: 'name' })}`,
    auth,
    schema: listOf(playerDocSchema),
  })
  return docs.map((doc) => ({
    id: String(doc.id),
    name: doc.name,
    isEcc1Eligible: doc.isEcc1Eligible === true,
    playingRole: doc.playingRole ?? null,
  }))
}

async function getEventAnswers(
  auth: BackendAuth,
  kind: 'fixture' | 'practice',
  id: number,
): Promise<Map<string, Answer>> {
  const { docs } = await backendRequest({
    path: `/availability-responses${toQuery({ [`where[${kind}][equals]`]: String(id), depth: '0' })}`,
    auth,
    schema: listOf(
      z.object({ player: relationIdSchema, response: z.enum(['going', 'not-going']) }),
    ),
  })
  return new Map(docs.map((doc) => [String(doc.player), doc.response]))
}

async function findSquad(auth: BackendAuth, fixtureId: number): Promise<SquadDoc | null> {
  const { docs } = await backendRequest({
    path: `/squads${toQuery({ 'where[fixture][equals]': String(fixtureId), depth: '0', limit: '1' })}`,
    auth,
    schema: listOf(squadDocSchema),
  })
  return docs[0] ?? null
}

/**
 * The match's squad, created open by the service account if it does not exist yet (only the
 * Board creates squads). Two requests creating it at once meet the unique fixture index; the
 * loser's error is expected, so the outcome is judged by reading the squad back.
 */
async function ensureSquad(auth: BackendAuth, fixtureId: number): Promise<SquadDoc> {
  const found = await findSquad(auth, fixtureId)
  if (found) return found
  const [creation] = await Promise.allSettled([
    backendRequest({
      method: 'POST',
      path: '/squads',
      auth: { as: 'service' },
      body: { fixture: fixtureId },
      schema: z.unknown(),
    }),
  ])
  const created = await findSquad(auth, fixtureId)
  if (created) return created
  throw new Error(`The squad for fixture ${String(fixtureId)} could not be created or read`, {
    cause: creation.status === 'rejected' ? creation.reason : undefined,
  })
}

/** The team's announced squad of its previous match, for carry-overs and no-shows (R-13, R-14). */
async function getPreviousSquad(auth: BackendAuth, teamId: number, before: LocalDate) {
  const { docs } = await backendRequest({
    path: `/fixtures${toQuery({
      'where[date][less_than]': dayStart(before),
      'where[or][0][team1][equals]': String(teamId),
      'where[or][1][team2][equals]': String(teamId),
      depth: '0',
      sort: '-date',
      limit: '1',
    })}`,
    auth,
    schema: listOf(z.object({ id: z.number() })),
  })
  const [previous] = docs
  if (!previous) return null
  const squad = await findSquad(auth, previous.id)
  return squad?.status === 'approved' ? squad : null
}

/**
 * Who attended these practices, by player: the practices that count for a match, of any team, since
 * practices are open to every member (R-2).
 */
async function getAttendance(auth: BackendAuth, practiceIds: readonly string[]) {
  if (practiceIds.length === 0) return new Map<string, Set<string>>()
  const { docs } = await backendRequest({
    path: `/attendance${toQuery({
      'where[practice][in]': practiceIds.map((id) => id.replace('practice-', '')).join(','),
      'where[attended][equals]': 'true',
      depth: '0',
    })}`,
    auth,
    schema: listOf(z.object({ player: relationIdSchema, practice: relationIdSchema })),
  })
  const byPlayer = new Map<string, Set<string>>()
  for (const doc of docs) {
    const attended = byPlayer.get(String(doc.player)) ?? new Set<string>()
    attended.add(`practice-${String(doc.practice)}`)
    byPlayer.set(String(doc.player), attended)
  }
  return byPlayer
}

async function getPracticeRecords(
  auth: BackendAuth,
  practiceId: number,
): Promise<AttendanceRecord[]> {
  const { docs } = await backendRequest({
    path: `/attendance${toQuery({ 'where[practice][equals]': String(practiceId), depth: '0' })}`,
    auth,
    schema: listOf(
      z.object({ id: z.number(), player: relationIdSchema, attended: z.boolean().nullish() }),
    ),
  })
  return docs.map((doc) => ({
    id: doc.id,
    playerId: String(doc.player),
    attended: doc.attended === true,
  }))
}

const openCorrectionSchema = z.object({
  id: z.number(),
  note: z.string().nullish(),
  player: z.object({ name: z.string() }),
  practice: z.object({ date: z.string() }),
})

/** The team's open correction requests, oldest practice first (UC-18). */
async function getOpenCorrections(auth: BackendAuth, teamId: number): Promise<TeamCorrection[]> {
  const { docs } = await backendRequest({
    path: `/attendance-corrections${toQuery({
      'where[team][equals]': String(teamId),
      'where[status][equals]': 'requested',
      depth: '1',
    })}`,
    auth,
    schema: listOf(openCorrectionSchema),
  })
  return docs
    .map((doc) => ({
      id: doc.id,
      playerName: doc.player.name,
      practiceDate: toLocalDay(doc.practice.date),
      note: doc.note ?? '',
    }))
    .sort((a, b) => a.practiceDate.localeCompare(b.practiceDate))
}

type SquadSummary = { status: SquadStatus; hasRecordedNoShows: boolean }

async function getSquadSummaries(auth: BackendAuth, fixtureIds: readonly number[]) {
  if (fixtureIds.length === 0) return new Map<number, SquadSummary>()
  const { docs } = await backendRequest({
    path: `/squads${toQuery({ 'where[fixture][in]': fixtureIds.join(','), depth: '0' })}`,
    auth,
    schema: listOf(
      z.object({
        fixture: relationIdSchema,
        status: squadStatusSchema,
        noShowsRecordedAt: z.string().nullish(),
      }),
    ),
  })
  return new Map(
    docs.map((doc) => [
      doc.fixture,
      { status: doc.status, hasRecordedNoShows: Boolean(doc.noShowsRecordedAt) },
    ]),
  )
}

/**
 * A team's week: its practices with their check-in, its matches with their squad. A captain gets
 * their own team; an admin the team they asked for (the first club team by default) and the list
 * of teams to switch between.
 */
export async function getBackendTeamWeek(
  actor: TeamActor,
  requestedTeamId: number | null,
  now: Date,
): Promise<TeamWeek> {
  const auth = authOf(actor)
  const today = getLocalDate(now)
  const monday = startOfWeek(today)
  const [schedule, recent] = await Promise.all([
    getClubSchedule(auth, monday),
    getMatches(auth, addDays(monday, -DAYS_PER_WEEK), monday),
  ])
  // ECC I, ECC II, ECC III: the order members name them in.
  const teams = [...schedule.teams.values()].sort((a, b) => a.name.localeCompare(b.name))
  const teamId =
    actor.teamId ??
    (requestedTeamId !== null && schedule.teams.has(requestedTeamId)
      ? requestedTeamId
      : Number(teams[0]?.id ?? 0))
  const team = schedule.teams.get(teamId) ?? unnamedTeam(teamId)
  const ours = (match: ScheduledEvent) => match.team.id === team.id
  const candidates = [...recent.filter(ours), ...schedule.matches.filter(ours)]
  const [summaries, corrections] = await Promise.all([
    getSquadSummaries(
      auth,
      candidates.map((match) => fixtureNumber(match.id)),
    ),
    getOpenCorrections(auth, teamId),
  ])
  // Last week's matches stay listed while they were announced: the captain still has to record
  // no-shows (UC-19) and send the signed sheet by the Tuesday after (UC-22, § 25 DCB-SPO).
  const matches = candidates.filter(
    (match) =>
      match.date >= monday || summaries.get(fixtureNumber(match.id))?.status === 'approved',
  )

  return {
    team,
    choices: actor.isAdmin ? teams : [],
    practices: schedule.practices
      .filter((doc) => doc.team === teamId)
      .sort((a, b) => a.date.localeCompare(b.date))
      .map((doc) => ({
        event: toPracticeEvent(doc, team),
        practiceId: doc.id,
        isRecorded: doc.isRecorded === true,
        isCancelled: doc.isCancelled === true,
        canCheckIn: doc.isCancelled !== true && toLocalDay(doc.date) <= today,
      })),
    matches: matches.map((match) => ({
      event: match,
      fixtureId: fixtureNumber(match.id),
      squadStatus: summaries.get(fixtureNumber(match.id))?.status ?? 'open',
      // Only an announced match that has been played still needs its no-shows (UC-19).
      needsNoShows:
        summaries.get(fixtureNumber(match.id))?.status === 'approved' &&
        match.date <= today &&
        !summaries.get(fixtureNumber(match.id))?.hasRecordedNoShows,
    })),
    corrections,
  }
}

export type CheckInData = {
  checkIn: CheckIn
  teamId: number
  records: AttendanceRecord[]
  answers: Map<string, Answer>
}

/** A practice the actor may check in, with who said Going and who is marked present, or `null`. */
export async function loadCheckIn(
  actor: TeamActor,
  practiceId: number,
  now: Date,
): Promise<CheckInData | null> {
  const auth = authOf(actor)
  const practice = await findById(() =>
    backendRequest({
      path: `/practice-sessions/${String(practiceId)}?depth=0`,
      auth,
      schema: practiceDocSchema,
    }),
  )
  if (!practice || !canManageTeam(actor, practice.team)) return null
  const teamId = practice.team

  const [teams, answers, records] = await Promise.all([
    getClubTeams(auth),
    getEventAnswers(auth, 'practice', practiceId),
    getPracticeRecords(auth, practiceId),
  ])
  // Practices are open to every member: whoever said Going, from either squad, is on the list.
  const goingIds = [...answers].filter(([, answer]) => answer === 'going').map(([id]) => id)
  const players = await getPlayers(auth, teamId, [
    ...new Set([...records.map((record) => record.playerId), ...goingIds]),
  ])
  const team = teams.get(teamId) ?? unnamedTeam(teamId)
  const isRecorded = practice.isRecorded === true
  const isCancelled = practice.isCancelled === true
  const recordByPlayer = new Map(records.map((record) => [record.playerId, record]))
  const saidGoing = (id: string) => (answers.get(id) === 'going' ? 0 : 1)

  return {
    checkIn: {
      practice: toPracticeEvent(practice, team),
      practiceId,
      isRecorded,
      isCancelled,
      canCheckIn: !isCancelled && toLocalDay(practice.date) <= getLocalDate(now),
      players: players
        .map((player) => {
          const answer = answers.get(player.id) ?? null
          return {
            id: player.id,
            name: player.name,
            answer,
            isPresent: recordByPlayer.get(player.id)?.attended ?? false,
          }
        })
        .sort((a, b) => saidGoing(a.id) - saidGoing(b.id)),
    },
    teamId,
    records,
    answers,
  }
}

export type SelectionData = {
  selection: SquadSelection
  squadId: number
  deadlineDay: DeadlineDay
  exceptionIds: string[]
  /** Selected players the captain marked absent (UC-19), and when they confirmed. */
  noShowIds: string[]
  noShowsRecordedAt: string | null
  /** Names of every player the screen may show, picked players who changed their answer included. */
  names: Record<string, string>
  /** Each of those players' role in the side (bat, ball, both, keeper), where the website has it. */
  roles: Record<string, PlayingRole | null>
}

/** A match the actor may select for, with everyone they may pick and the squad so far, or `null`. */
export async function loadSelection(
  actor: TeamActor,
  fixtureId: number,
  now: Date,
): Promise<SelectionData | null> {
  const auth = authOf(actor)
  const fixture = await findById(() =>
    backendRequest({
      path: `/fixtures/${String(fixtureId)}?depth=1`,
      auth,
      schema: fixtureDocSchema,
    }),
  )
  const match = fixture ? toMatchEvent(fixture) : null
  const teamId = Number(match?.team.id)
  if (!match || !canManageTeam(actor, teamId)) return null

  const today = getLocalDate(now)
  const seasonStart = getSeasonStart(today)
  const [squad, previous, answers, practices] = await Promise.all([
    ensureSquad(auth, fixtureId),
    getPreviousSquad(auth, teamId, match.date),
    getEventAnswers(auth, 'fixture', fixtureId),
    getSeasonPractices(auth, seasonStart),
  ])
  const carryOvers = previous ? getCarryOvers(toPicks(previous)) : []
  const exceptionIds = ids(squad.exceptions)
  const saved = toPicks(squad)
  const [players, attendedByPlayer] = await Promise.all([
    getPlayers(auth, teamId, [...new Set([...carryOvers, ...saved.map((pick) => pick.playerId)])]),
    getAttendance(auth, getCountingPracticeIds({ practices, matchDate: match.date, seasonStart })),
  ])
  const candidates = buildCandidates({
    players,
    answers,
    isFirstTeam: isFirstTeam(match.team.name),
    practices,
    attendedByPlayer,
    carryOvers,
    noShows: new Set(ids(previous?.noShows)),
    exceptions: new Set(exceptionIds),
    matchDate: match.date,
    today,
    seasonStart,
  })
  const notGoing = [...answers.values()].filter((answer) => answer === 'not-going').length

  return {
    selection: {
      fixtureId,
      match,
      status: squad.status,
      note: squad.note ?? null,
      candidates,
      picks: saved,
      notGoing,
      awaiting: players.filter((player) => !answers.has(player.id)).length,
    },
    squadId: squad.id,
    deadlineDay: squad.deadlineDay ?? DEFAULT_DEADLINE_DAY,
    exceptionIds,
    noShowIds: ids(squad.noShows),
    noShowsRecordedAt: squad.noShowsRecordedAt ?? null,
    names: Object.fromEntries(players.map((player) => [player.id, player.name])),
    roles: Object.fromEntries(players.map((player) => [player.id, player.playingRole])),
  }
}
