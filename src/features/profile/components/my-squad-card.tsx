'use client'

import { ChevronRight, Shield } from 'lucide-react'
import { motion } from 'motion/react'
import { useTranslations } from 'next-intl'

import { Link } from '@/i18n/navigation'

import type { MySquad } from '../types'
import { SquadLeaders } from './squad-leaders'

const MotionLink = motion.create(Link)

export type MySquadCardProps = {
  squad: MySquad
}

/** One of the member's season squads on their profile; the whole card opens its players. */
export function MySquadCard({ squad }: MySquadCardProps) {
  const t = useTranslations('profile.squad')

  return (
    <MotionLink
      href={`/profile/squad?squad=${squad.id}`}
      whileTap={{ scale: 0.98 }}
      className="group flex flex-col gap-3 surface-card p-5 transition-colors duration-150 hover:bg-surface-raised"
    >
      <span className="flex items-start justify-between gap-3">
        <span className="flex min-w-0 flex-col gap-1">
          <span className="inline-flex items-center gap-1.5 text-xs font-bold tracking-[0.15em] text-accent-match uppercase">
            <Shield aria-hidden="true" className="size-4" />
            {t('season', { season: squad.season })}
          </span>
          <span className="font-display text-2xl leading-tight font-bold text-balance">
            {squad.name}
          </span>
        </span>
        <span className="shrink-0 rounded-full bg-surface-raised px-3 py-1 text-sm font-semibold tabular-nums">
          {t('playerCount', { count: squad.players.length })}
        </span>
      </span>
      <SquadLeaders squad={squad} />
      <span className="inline-flex items-center gap-1 self-end text-sm font-semibold text-accent-match">
        {t('open')}
        <ChevronRight
          aria-hidden="true"
          className="size-4 transition-transform duration-150 group-hover:translate-x-0.5 motion-reduce:transition-none"
        />
      </span>
    </MotionLink>
  )
}
