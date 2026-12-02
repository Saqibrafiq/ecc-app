export { WeekView, type WeekViewProps } from './components/week-view'
export { getEventDeadline } from './domain/build-week'
export { answerAction, type AnswerResult } from './server/actions'
export {
  type ClubSchedule,
  getClubSchedule,
  getClubTeams,
  getMatches,
  getSeasonPractices,
} from './server/club-schedule'
export {
  answerDocSchema,
  fixtureDocSchema,
  type PracticeDoc,
  practiceDocSchema,
  toLocalDay,
  toMatchEvent,
  toPracticeEvent,
  toTeamPractice,
} from './server/map-backend'
export {
  getAnswers,
  getAttendedPracticeIds,
  getMatchSquads,
  getSquadTeamId,
  type MemberRef,
} from './server/member-data'
export { getMyWeek, type WeekResult } from './server/queries'
export { getPreviewNow } from './server/sample-week'
export type {
  Answer,
  MyWeek,
  SaveAnswer,
  ScheduledEvent,
  SeasonPractice,
  Team,
  WeekEvent,
} from './types'
