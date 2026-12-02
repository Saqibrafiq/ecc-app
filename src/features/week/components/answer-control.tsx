'use client'

import { Check, X } from 'lucide-react'
import { AnimatePresence, motion } from 'motion/react'
import { useTranslations } from 'next-intl'

import { cn } from '@/shared/lib/cn'

import type { Answer } from '../types'

export type AnswerControlProps = {
  /** Unique per event, so each card's selection pill glides on its own. */
  eventId: string
  answer: Answer | null
  isOpen: boolean
  /** Going and Not going; tapping the current answer again calls `onClear`. */
  onAnswer: (answer: Answer) => void
  onClear: () => void
}

const PILL = { type: 'spring', stiffness: 520, damping: 38 } as const
const POP = { type: 'spring', stiffness: 600, damping: 26 } as const

const OPTIONS = [
  { answer: 'going', icon: Check, pill: 'bg-status-going-solid', label: 'going' },
  { answer: 'not-going', icon: X, pill: 'bg-status-missed-solid', label: 'notGoing' },
] as const

/**
 * Going / Not going as two clear buttons. The chosen one fills with its colour (green or rose);
 * tapping it again takes the answer back, so a mistaken tap is never final. Disabled once
 * answers have closed.
 */
export function AnswerControl({ eventId, answer, isOpen, onAnswer, onClear }: AnswerControlProps) {
  const t = useTranslations('week.event')
  const tButton = useTranslations('button')

  return (
    <div className="flex flex-col gap-2">
      <div
        role="group"
        aria-label={t('yourAnswer')}
        className="grid grid-cols-2 gap-1 rounded-2xl bg-surface-sunken p-1"
      >
        {OPTIONS.map((option) => {
          const isChosen = answer === option.answer
          const Icon = option.icon
          return (
            <motion.button
              key={option.answer}
              type="button"
              aria-pressed={isChosen}
              disabled={!isOpen}
              whileTap={{ scale: 0.96 }}
              onClick={() => {
                if (isChosen) onClear()
                else onAnswer(option.answer)
              }}
              className={cn(
                'relative flex min-h-12 items-center justify-center gap-2 rounded-xl text-base font-semibold transition-colors duration-150 disabled:cursor-not-allowed',
                isChosen
                  ? 'text-text-on-accent'
                  : 'text-text-default hover:bg-surface-raised/70 disabled:text-text-muted disabled:hover:bg-transparent',
              )}
            >
              {isChosen && (
                <motion.span
                  layoutId={`answer-pill-${eventId}`}
                  transition={PILL}
                  aria-hidden="true"
                  className={cn('absolute inset-0 rounded-xl', option.pill)}
                />
              )}
              <span className="relative flex items-center gap-2">
                <AnimatePresence initial={false} mode="popLayout">
                  <motion.span
                    key={isChosen ? 'chosen' : 'open'}
                    initial={{ scale: 0.5, opacity: 0 }}
                    animate={{ scale: 1, opacity: 1, transition: POP }}
                    exit={{ scale: 0.5, opacity: 0 }}
                    className="inline-flex"
                  >
                    <Icon aria-hidden="true" className="size-5" strokeWidth={isChosen ? 3 : 2.25} />
                  </motion.span>
                </AnimatePresence>
                {tButton(option.label)}
              </span>
            </motion.button>
          )
        })}
      </div>
      <AnimatePresence initial={false}>
        {answer && isOpen && (
          <motion.p
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.18 }}
            className="overflow-hidden text-center text-xs text-text-muted"
          >
            {t('undoHint')}
          </motion.p>
        )}
      </AnimatePresence>
    </div>
  )
}
