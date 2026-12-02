import { CalendarOff, Link2Off, Users } from 'lucide-react'
import { useFormatter, useTranslations } from 'next-intl'

import { Stagger } from '@/shared/ui/stagger'
import { StateCard } from '@/shared/ui/state-card'

import type { WeekResult } from '../server/queries'
import type { SaveAnswer, WeekEvent } from '../types'
import { AttendanceCard } from './attendance-card'
import { toDisplayDate } from '@/shared/lib/display-date'
import { WeekEvents } from './week-events'
import { WeekHeader } from './week-header'
import { WeekStrip } from './week-strip'

export type WeekViewProps = {
  result: Exclude<WeekResult, { kind: 'signed-out' }>
  saveAnswer?: SaveAnswer
}

/** A player's week: what to answer, what counts for selection, and the other teams' events. */
export function WeekView({ result, saveAnswer }: WeekViewProps) {
  const t = useTranslations('weekState')
  const format = useFormatter()

  if (result.kind === 'unlinked') {
    return (
      <StateCard
        headingLevel={1}
        icon={<Link2Off aria-hidden="true" className="size-5" />}
        title={t('unlinked.title')}
        text={t('unlinked.text')}
      />
    )
  }
  if (result.kind === 'no-squad') {
    return (
      <StateCard
        headingLevel={1}
        icon={<Users aria-hidden="true" className="size-5" />}
        title={t('noSquad.title')}
        text={t('noSquad.text')}
      />
    )
  }

  const { week, memberName, isPreview, nextMatch } = result
  const match = week.ownEvents.find((event) => event.kind === 'match')
  const day = (date: WeekEvent['date']) => format.dateTime(toDisplayDate(date), { weekday: 'long' })
  const nextMatchText =
    nextMatch &&
    t('quiet.next', {
      title: nextMatch.opponent ?? '',
      date: format.dateTime(toDisplayDate(nextMatch.date), {
        weekday: 'long',
        day: 'numeric',
        month: 'long',
      }),
    })

  return (
    <Stagger className="flex flex-col gap-5">
      <WeekHeader key="header" week={week} memberName={memberName} isPreview={isPreview} />
      <WeekStrip key="strip" days={week.days} />
      {week.ownEvents.length === 0 && (
        <StateCard
          key="quiet"
          icon={<CalendarOff aria-hidden="true" className="size-5" />}
          title={t('quiet.title')}
          text={[t('quiet.text'), nextMatchText].filter(Boolean).join(' ')}
        />
      )}
      <WeekEvents
        key="events"
        ownEvents={week.ownEvents}
        otherEvents={week.otherEvents}
        saveAnswer={saveAnswer}
      />
      {week.attendance && match && (
        <AttendanceCard key="attendance" attendance={week.attendance} matchDay={day(match.date)} />
      )}
    </Stagger>
  )
}
