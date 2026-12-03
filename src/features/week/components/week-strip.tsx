import { Dumbbell, Trophy } from 'lucide-react'
import { useFormatter, useTranslations } from 'next-intl'

import { cn } from '@/shared/lib/cn'
import { toDisplayDate } from '@/shared/lib/display-date'

import type { DayMarker, WeekDay } from '../types'

export type WeekStripProps = {
  days: readonly WeekDay[]
}

function MarkerIcon({ marker, isToday }: { marker: DayMarker; isToday: boolean }) {
  const Icon = marker.kind === 'match' ? Trophy : Dumbbell
  return (
    <Icon
      aria-hidden="true"
      strokeWidth={2.5}
      className={cn(
        'size-3.5',
        isToday && 'text-text-on-accent',
        !isToday && marker.kind === 'match' && 'text-accent-match',
        !isToday && marker.kind === 'practice' && 'text-accent-practice',
        // The other team's practice: open to everyone, drawn lighter than the own team's.
        !marker.isOwnSquad && 'opacity-60',
      )}
    />
  )
}

/**
 * Monday to Sunday at a glance: today in gold, the own team's match and every practice of the club
 * marked with an icon (practices are open to every member; the other team's are drawn lighter).
 */
export function WeekStrip({ days }: WeekStripProps) {
  const t = useTranslations('week')
  const format = useFormatter()

  return (
    <ol aria-label={t('days')} className="grid grid-cols-7 gap-1.5">
      {days.map((day) => {
        const date = toDisplayDate(day.date)
        const hasOwnMatch = day.markers.some((m) => m.kind === 'match' && m.isOwnSquad)
        const labels = day.markers.map((m) =>
          m.kind === 'match'
            ? t('marker.match')
            : t(m.isOwnSquad ? 'marker.practice' : 'marker.otherPractice'),
        )
        return (
          <li
            key={day.date}
            aria-current={day.isToday ? 'date' : undefined}
            className={cn(
              'flex flex-col items-center gap-1 rounded-2xl border py-2.5',
              day.isToday
                ? 'border-transparent bg-linear-to-b from-accent-match-hover to-accent-match text-text-on-accent shadow-[0_8px_18px_-10px_var(--color-accent-match)]'
                : 'border-border-default bg-surface-card/70',
              !day.isToday && hasOwnMatch && 'border-accent-match/70',
            )}
          >
            <span
              className={cn('text-[0.6875rem] font-semibold', !day.isToday && 'text-text-muted')}
            >
              {format.dateTime(date, { weekday: 'short' })}
            </span>
            <span className="font-display text-2xl leading-none font-bold tabular-nums">
              {format.dateTime(date, { day: 'numeric' })}
            </span>
            <span className="flex h-3.5 items-center gap-0.5">
              {day.markers.map((marker, index) => (
                <MarkerIcon
                  key={`${marker.kind}-${String(index)}`}
                  marker={marker}
                  isToday={day.isToday}
                />
              ))}
            </span>
            {(labels.length > 0 || day.isToday) && (
              <span className="sr-only">
                {[day.isToday && t('today'), ...labels].filter(Boolean).join(', ')}
              </span>
            )}
          </li>
        )
      })}
    </ol>
  )
}
