'use client'

import { BellRing, CircleCheck } from 'lucide-react'
import { AnimatePresence, motion } from 'motion/react'
import { useTranslations } from 'next-intl'

export type AnswersBannerProps = {
  count: number
  /** Short names of the events still to answer, e.g. "Saturday's match". */
  events: readonly string[]
}

const SWAP = { duration: 0.16 } as const

/** How many answers the member still owes this week, or a calm "all answered". */
export function AnswersBanner({ count, events }: AnswersBannerProps) {
  const t = useTranslations('week.banner')

  return (
    <section aria-live="polite" aria-atomic="true">
      <AnimatePresence mode="wait" initial={false}>
        {count > 0 ? (
          <motion.div
            key="needed"
            initial={{ opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={SWAP}
            className="flex items-center gap-3 rounded-[var(--radius-card)] bg-linear-to-br from-accent-match-hover to-accent-match px-4 py-3.5 text-text-on-accent shadow-[0_12px_28px_-14px_var(--color-accent-match)]"
          >
            <span className="flex size-11 shrink-0 items-center justify-center rounded-full bg-text-on-accent/10">
              <BellRing
                aria-hidden="true"
                className="size-5 motion-safe:animate-[pulse_2.4s_ease-in-out_infinite]"
              />
            </span>
            <AnimatePresence mode="popLayout" initial={false}>
              <motion.span
                key={count}
                initial={{ opacity: 0, scale: 0.6 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.6 }}
                transition={SWAP}
                className="font-display text-4xl leading-none font-bold tabular-nums"
              >
                {count}
              </motion.span>
            </AnimatePresence>
            <span className="flex flex-col">
              <span className="font-bold">{t('needed', { count })}</span>
              <span className="text-sm">{t('which', { events: events.join(' · ') })}</span>
            </span>
          </motion.div>
        ) : (
          <motion.div
            key="done"
            initial={{ opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={SWAP}
            className="flex items-center gap-3 rounded-[var(--radius-card)] border border-status-going-solid/30 bg-status-going-surface/45 px-4 py-3.5"
          >
            <span className="flex size-11 shrink-0 items-center justify-center rounded-full bg-status-going-solid/20">
              <CircleCheck aria-hidden="true" className="size-6 text-status-going-text" />
            </span>
            <span className="flex flex-col">
              <span className="font-bold text-status-going-text">{t('allDone')}</span>
              <span className="text-sm text-text-muted">{t('allDoneText')}</span>
            </span>
          </motion.div>
        )}
      </AnimatePresence>
    </section>
  )
}
