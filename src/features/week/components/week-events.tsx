'use client'

import { CalendarRange } from 'lucide-react'
import { useFormatter, useTranslations } from 'next-intl'
import { useState, useTransition } from 'react'

import { toDisplayDate } from '@/shared/lib/display-date'

import type { Answer, MemberAnswer, SaveAnswer, WeekEvent } from '../types'
import { AnswersBanner } from './answers-banner'
import { EventCard } from './event-card'
import { ReasonSheet } from './reason-sheet'

export type WeekEventsProps = {
  /** The member's own team's events. */
  ownEvents: readonly WeekEvent[]
  /** The other teams' events: practices open to every member, matches to help out at. */
  otherEvents: readonly WeekEvent[]
  /** Saves on the server; without it (the preview) answers stay in the page. */
  saveAnswer?: SaveAnswer
}

/** The other teams' events, one section per team (own team first is display order only, R-7). */
function groupByTeam(events: readonly WeekEvent[]) {
  const groups = new Map<string, { name: string; events: WeekEvent[] }>()
  for (const event of events) {
    const group = groups.get(event.team.id) ?? { name: event.team.name, events: [] }
    group.events.push(event)
    groups.set(event.team.id, group)
  }
  return [...groups.entries()]
}

function initialAnswers(events: readonly WeekEvent[]): Record<string, MemberAnswer> {
  const answers: Record<string, MemberAnswer> = {}
  for (const event of events) {
    if (event.answer) answers[event.id] = { answer: event.answer, reason: event.reason }
  }
  return answers
}

/**
 * The week's events with the member's answers: the own team's first with the banner counting what
 * is still open, then the other team's (display order only, R-7). An answer shows at once; if the
 * server refuses it, the card returns to the earlier state and says why. "Not going" asks for the
 * reason first; tapping the current answer again takes it back.
 */
export function WeekEvents({ ownEvents, otherEvents, saveAnswer }: WeekEventsProps) {
  const t = useTranslations('week')
  const tState = useTranslations('weekState')
  const format = useFormatter()
  const [answers, setAnswers] = useState(() => initialAnswers([...ownEvents, ...otherEvents]))
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [reasonFor, setReasonFor] = useState<WeekEvent | null>(null)
  const [, startSaving] = useTransition()

  const save = (eventId: string, answer: Answer | null, reason: string | null) => {
    const previous = answers[eventId]
    setAnswers(({ [eventId]: _replaced, ...rest }) =>
      answer ? { ...rest, [eventId]: { answer, reason } } : rest,
    )
    setErrors(({ [eventId]: _cleared, ...rest }) => rest)
    if (!saveAnswer) return

    startSaving(async () => {
      const { status } = await saveAnswer({ eventId, answer, reason })
      if (status === 'saved') return
      setAnswers(({ [eventId]: _failed, ...rest }) =>
        previous ? { ...rest, [eventId]: previous } : rest,
      )
      setErrors((current) => ({
        ...current,
        [eventId]: status === 'closed' ? tState('closed') : tState('saveFailed'),
      }))
    })
  }

  const weekday = (event: WeekEvent) =>
    format.dateTime(toDisplayDate(event.date), { weekday: 'long' })
  const match = ownEvents.find((event) => event.kind === 'match')
  const open = ownEvents.filter(
    (event) => event.isOpen && !event.announcement && !(event.id in answers),
  )
  const openNames = open.map((event) =>
    event.kind === 'match'
      ? t('banner.matchOn', { day: weekday(event) })
      : t('banner.practiceOn', { day: weekday(event) }),
  )

  const card = (event: WeekEvent) => (
    <EventCard
      key={event.id}
      event={event}
      answer={answers[event.id]?.answer ?? null}
      reason={answers[event.id]?.reason ?? null}
      error={errors[event.id]}
      forMatchDay={
        event.isOwnSquad && event.kind === 'practice' && match && match.date > event.date
          ? weekday(match)
          : undefined
      }
      onAnswer={(answer) => {
        if (answer === 'going') save(event.id, 'going', null)
        else setReasonFor(event)
      }}
      onClear={() => {
        save(event.id, null, null)
      }}
    />
  )

  return (
    <div className="flex flex-col gap-4">
      {ownEvents.length > 0 && <AnswersBanner count={open.length} events={openNames} />}
      {ownEvents.map(card)}
      {groupByTeam(otherEvents).map(([teamId, group]) => (
        <section
          key={teamId}
          aria-labelledby={`other-team-${teamId}`}
          className="flex flex-col gap-3 pt-2"
        >
          <div className="flex flex-col gap-0.5 px-1">
            <h2
              id={`other-team-${teamId}`}
              className="inline-flex items-center gap-2 font-display text-xl font-bold"
            >
              <CalendarRange aria-hidden="true" className="size-5 text-accent-practice" />
              {t('other.title', { team: group.name })}
            </h2>
            <p className="text-sm text-text-muted">{t('other.subtitle')}</p>
          </div>
          {group.events.map(card)}
        </section>
      ))}
      <ReasonSheet
        key={reasonFor?.id ?? 'closed'}
        open={reasonFor !== null}
        initialReason={(reasonFor && answers[reasonFor.id]?.reason) ?? ''}
        onSave={(reason) => {
          if (reasonFor) save(reasonFor.id, 'not-going', reason)
          setReasonFor(null)
        }}
        onClose={() => {
          setReasonFor(null)
        }}
      />
    </div>
  )
}
