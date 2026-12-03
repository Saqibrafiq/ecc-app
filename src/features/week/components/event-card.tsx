'use client'

import { ChevronRight, Clock, Dumbbell, Lock, MapPin, Trophy, Users } from 'lucide-react'
import { AnimatePresence, motion } from 'motion/react'
import { useFormatter, useTranslations } from 'next-intl'

import { Link } from '@/i18n/navigation'
import { cn } from '@/shared/lib/cn'
import { toDisplayDate } from '@/shared/lib/display-date'
import { DateTile } from '@/shared/ui/date-tile'

import type { Answer, WeekEvent } from '../types'
import { AnswerControl } from './answer-control'

export type EventCardProps = {
  event: WeekEvent
  answer: Answer | null
  reason: string | null
  /** Why the last answer was not saved, if it was not. */
  error?: string
  /** For the own team's practice: the day of the squad's match after it, e.g. "Saturday". */
  forMatchDay?: string
  onAnswer: (answer: Answer) => void
  onClear: () => void
}

const T20_OVERS = 20
const MotionLink = motion.create(Link)

function useHeading(event: WeekEvent, forMatchDay: string | undefined) {
  const t = useTranslations('week.event')
  const formatOvers = (overs: number) =>
    overs === T20_OVERS ? t('format.t20') : t('format.overs', { overs })
  if (event.kind === 'match') {
    return [event.competition, event.overs && formatOvers(event.overs)].filter(Boolean).join(' · ')
  }
  if (!event.isOwnSquad) return t('openToAll')
  return forMatchDay ? t('forMatch', { day: forMatchDay }) : ''
}

/**
 * A match or practice of the week with its deadline and the member's answer. The own team's
 * events are full cards; the other team's are compact, with their team named: its practice is
 * open to every member, its match is an offer to help (R-16). Once the squad is announced the
 * answer gives way to the team sheet.
 */
export function EventCard({
  event,
  answer,
  reason,
  error,
  forMatchDay,
  onAnswer,
  onClear,
}: EventCardProps) {
  const t = useTranslations('week.event')
  const format = useFormatter()
  const isMatch = event.kind === 'match'
  const headingId = `event-${event.id}`
  const KindIcon = isMatch ? Trophy : Dumbbell
  const detail = useHeading(event, forMatchDay)

  const closesAt = format.dateTime(new Date(event.closesAt), {
    weekday: 'short',
    hour: '2-digit',
    minute: '2-digit',
    // The club works in 24-hour time, in English too.
    hourCycle: 'h23',
  })
  const title = isMatch
    ? t('versus', { opponent: event.opponent ?? '' })
    : t('practiceTitle', { team: event.team.name })
  const place = isMatch ? `${event.isHome ? t('home') : t('away')} · ${event.ground}` : event.ground

  return (
    <article aria-labelledby={headingId} className="overflow-hidden surface-card">
      <div className="flex items-center justify-between gap-3 px-4 pt-4">
        <span
          className={cn(
            'inline-flex min-w-0 items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold',
            isMatch
              ? 'bg-accent-match/15 text-accent-match'
              : 'bg-accent-practice/15 text-accent-practice',
          )}
        >
          <KindIcon aria-hidden="true" className="size-3.5 shrink-0" />
          <span className="truncate">
            {[isMatch ? t('match') : t('practice'), !event.isOwnSquad && event.team.name]
              .filter(Boolean)
              .join(' · ')}
          </span>
        </span>
        <span
          className={cn(
            'inline-flex shrink-0 items-center gap-1 text-xs font-semibold',
            event.isOpen ? 'text-text-default' : 'text-text-muted',
          )}
        >
          {event.isOpen ? (
            <Clock aria-hidden="true" className="size-3.5" />
          ) : (
            <Lock aria-hidden="true" className="size-3.5" />
          )}
          {event.isOpen ? t('answerBy', { when: closesAt }) : t('closed')}
        </span>
      </div>

      <div className="grid grid-cols-[auto_1fr] items-center gap-4 px-4 py-4">
        <DateTile date={toDisplayDate(event.date)} tone={isMatch ? 'match' : 'practice'} />
        <div className="flex min-w-0 flex-col gap-1.5">
          <h2
            id={headingId}
            className={cn(
              'font-display leading-none font-bold text-balance',
              event.isOwnSquad ? 'text-3xl' : 'text-2xl',
            )}
          >
            {title}
          </h2>
          {detail && <span className="text-sm font-medium text-text-default/90">{detail}</span>}
          <span className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-text-muted">
            {event.startTime && (
              <span className="inline-flex items-center gap-1">
                <Clock aria-hidden="true" className="size-3.5" />
                {event.startTime}
              </span>
            )}
            <span className="inline-flex min-w-0 items-center gap-1">
              <MapPin aria-hidden="true" className="size-3.5 shrink-0" />
              <span className="truncate">{place}</span>
            </span>
          </span>
          {isMatch && !event.isOwnSquad && (
            <span className="text-xs text-text-muted">
              {t('borrowHint', { team: event.team.name })}
            </span>
          )}
        </div>
      </div>

      {event.announcement ? (
        <MotionLink
          href={`/squad/${event.id.replace('fixture-', '')}`}
          whileTap={{ scale: 0.98 }}
          className="flex min-h-14 items-center gap-3 border-t border-border-default bg-accent-match/10 px-4 py-3 transition-colors duration-150 hover:bg-accent-match/15"
        >
          <Users aria-hidden="true" className="size-5 shrink-0 text-accent-match" />
          <span className="flex min-w-0 flex-1 flex-col">
            <span className="text-sm font-semibold">{t('squad.announced')}</span>
            <span className="text-sm text-text-muted">
              {t('squad.place', { role: event.announcement.role ?? 'none' })}
            </span>
          </span>
          <ChevronRight aria-hidden="true" className="size-5 shrink-0 text-text-muted" />
        </MotionLink>
      ) : (
        <div className="flex flex-col gap-2 px-4 pb-4">
          <AnswerControl
            eventId={event.id}
            answer={answer}
            isOpen={event.isOpen}
            onAnswer={onAnswer}
            onClear={onClear}
          />
          {error && (
            <p role="alert" className="text-sm font-medium text-status-missed-text">
              {error}
            </p>
          )}
          <AnimatePresence initial={false}>
            {answer === 'not-going' && reason && (
              <motion.p
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: 'auto' }}
                exit={{ opacity: 0, height: 0 }}
                className="overflow-hidden rounded-xl bg-surface-sunken px-3 py-2 text-sm text-text-muted"
              >
                “{reason}”
              </motion.p>
            )}
          </AnimatePresence>
        </div>
      )}
    </article>
  )
}
