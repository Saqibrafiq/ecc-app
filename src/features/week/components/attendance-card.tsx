'use client'

import { ListChecks } from 'lucide-react'
import { motion } from 'motion/react'
import { useFormatter, useTranslations } from 'next-intl'

import { cn } from '@/shared/lib/cn'
import { toDisplayDate } from '@/shared/lib/display-date'
import { OutcomeMark } from '@/shared/ui/outcome-mark'

import type { AttendanceSummary } from '../types'

export type AttendanceCardProps = {
  attendance: AttendanceSummary
  /** The day of the match these practices count for, e.g. "Saturday". */
  matchDay: string
}

const TONE = {
  met: 'text-status-going-text',
  possible: 'text-accent-match',
  out: 'text-status-missed-text',
} as const

/** The practice weeks that count for the next match, and what the member still needs (R-2, R-3). */
export function AttendanceCard({ attendance, matchDay }: AttendanceCardProps) {
  const t = useTranslations('week.attendance')
  const format = useFormatter()
  const { countdown } = attendance

  let message: string
  if (!attendance.isRuleActive) message = t('notActive')
  else if (countdown.kind === 'met') message = t('met', { day: matchDay })
  else if (countdown.kind === 'needs')
    message = t('needs', { needed: countdown.needed, of: countdown.of })
  else message = t('out')
  const tone = attendance.isRuleActive ? TONE[attendance.standing] : TONE.met

  return (
    <section aria-labelledby="attendance-heading" className="flex flex-col gap-4 surface-card p-4">
      <div className="flex items-center justify-between gap-3">
        <h2
          id="attendance-heading"
          className="inline-flex items-center gap-2 font-display text-xl font-bold"
        >
          <ListChecks aria-hidden="true" className="size-5 text-accent-practice" />
          {t('title')}
        </h2>
        <span className={cn('font-display text-3xl leading-none font-bold tabular-nums', tone)}>
          {t('count', { attended: attendance.attended, total: attendance.slots.length })}
        </span>
      </div>
      <ol className="grid grid-cols-4 gap-2">
        {attendance.slots.map((slot, index) => {
          const date = toDisplayDate(slot.date)
          return (
            <motion.li
              key={slot.id}
              initial={{ opacity: 0, scale: 0.8 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ delay: 0.05 * index, type: 'spring', stiffness: 420, damping: 26 }}
              className="flex flex-col items-center gap-1.5"
            >
              <OutcomeMark outcome={slot.outcome} label={t(`outcome.${slot.outcome}`)} />
              <span
                className={cn(
                  'text-xs',
                  slot.outcome === 'upcoming'
                    ? 'font-semibold text-accent-practice'
                    : 'text-text-muted',
                )}
              >
                {format.dateTime(date, { weekday: 'short', day: 'numeric', month: 'short' })}
              </span>
            </motion.li>
          )
        })}
      </ol>
      <p className="rounded-xl bg-surface-sunken px-3 py-2.5 text-sm leading-relaxed text-text-muted">
        {message}
      </p>
    </section>
  )
}
