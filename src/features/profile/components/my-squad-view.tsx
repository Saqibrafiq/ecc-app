'use client'

import { Shield, UsersRound } from 'lucide-react'
import { motion } from 'motion/react'
import { useTranslations } from 'next-intl'

import { Link } from '@/i18n/navigation'
import { cn } from '@/shared/lib/cn'
import { buttonVariants } from '@/shared/ui/button-variants'
import { PLAYING_ROLES, RoleIcon } from '@/shared/ui/role-icon'
import { ScreenHeader } from '@/shared/ui/screen-header'
import { Stagger } from '@/shared/ui/stagger'
import { StateCard } from '@/shared/ui/state-card'

import type { MySquad, SquadMate } from '../types'
import { SquadLeaders } from './squad-leaders'

export type MySquadViewProps = {
  /** The member's season squad, or `null` until the Board puts them in one. */
  squad: MySquad | null
  isPreview: boolean
}

/** Rows settle in one after another, quickly: a full squad is there within about 300 ms. */
const ROW_STAGGER_SECONDS = 0.012
const ROW_DURATION_SECONDS = 0.15

/** C or VC; on the member's own gold row it takes the row's colour. */
function LeaderBadge({ role, isSelf }: Pick<SquadMate, 'role' | 'isSelf'>) {
  const t = useTranslations('profile.squad')
  if (role === null) return null
  const isCaptain = role === 'captain'
  return (
    <abbr
      title={isCaptain ? t('captain') : t('viceCaptain')}
      className={cn(
        'flex size-8 shrink-0 items-center justify-center rounded-full font-display text-xs font-bold no-underline',
        isSelf && 'border-2 border-current',
        !isSelf && isCaptain && 'bg-accent-match text-text-on-accent',
        !isSelf && !isCaptain && 'bg-accent-match/15 text-accent-match',
      )}
    >
      {isCaptain ? 'C' : 'VC'}
    </abbr>
  )
}

type PlayerRowProps = {
  mate: SquadMate
  number: number
  isStandingIn: boolean
}

function PlayerRow({ mate, number, isStandingIn }: PlayerRowProps) {
  const t = useTranslations('profile.squad')
  const tRoles = useTranslations('roles')
  return (
    <motion.li
      initial={{ opacity: 0, y: 4 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: ROW_DURATION_SECONDS, delay: number * ROW_STAGGER_SECONDS }}
      className={cn(
        'flex min-h-14 items-center gap-3 px-4 py-2',
        mate.isSelf && 'bg-accent-match text-text-on-accent',
      )}
    >
      <span
        aria-hidden="true"
        className={cn(
          'w-6 shrink-0 text-right font-display text-lg font-bold tabular-nums',
          !mate.isSelf && 'text-text-muted',
        )}
      >
        {number}
      </span>
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="truncate font-semibold">{mate.name}</span>
        {mate.role === 'vice-captain' && isStandingIn && (
          <span
            className={cn(
              'text-xs font-bold tracking-wide uppercase',
              !mate.isSelf && 'text-accent-match',
            )}
          >
            {t('standingIn')}
          </span>
        )}
      </span>
      {mate.isSelf && (
        <span className="shrink-0 rounded-full border border-current px-2 py-0.5 font-display text-xs font-bold tracking-wider uppercase">
          {t('you')}
        </span>
      )}
      {mate.playingRole ? (
        <RoleIcon
          kind={mate.playingRole}
          label={tRoles(mate.playingRole)}
          className={mate.isSelf ? 'text-text-on-accent' : 'text-accent-practice'}
        />
      ) : (
        // Keeps the badges in one column when a player's role is not recorded.
        <span aria-hidden="true" className="size-5 shrink-0" />
      )}
      <span className="flex w-8 shrink-0 justify-center">
        <LeaderBadge role={mate.role} isSelf={mate.isSelf} />
      </span>
    </motion.li>
  )
}

/** How many batters, bowlers, all-rounders and wicketkeepers the squad has. */
function RoleMix({ players }: { players: readonly SquadMate[] }) {
  const t = useTranslations('profile.squad')
  const tRoles = useTranslations('roles')
  const counts = PLAYING_ROLES.map((kind) => ({
    kind,
    count: players.filter((mate) => mate.playingRole === kind).length,
  })).filter(({ count }) => count > 0)
  if (counts.length === 0) return null

  return (
    <ul aria-label={t('roleMix.label')} className="flex flex-wrap gap-2">
      {counts.map(({ kind, count }) => (
        <li
          key={kind}
          className="inline-flex items-center gap-1.5 rounded-full bg-surface-raised px-3 py-1 text-sm font-semibold"
        >
          <RoleIcon kind={kind} label={tRoles(kind)} className="size-4 text-accent-practice" />
          <span className="tabular-nums">{t(`roleMix.${kind}`, { count })}</span>
        </li>
      ))}
    </ul>
  )
}

function NoSquad({ isPreview }: { isPreview: boolean }) {
  const t = useTranslations('profile.squad')
  const tProfile = useTranslations('profile')
  return (
    <Stagger className="flex flex-col gap-6">
      <ScreenHeader
        eyebrow={tProfile('eyebrow')}
        title={t('card')}
        back={{ href: '/profile', label: t('back') }}
        previewNote={isPreview ? tProfile('preview') : undefined}
      />
      <StateCard
        icon={<Shield aria-hidden="true" className="size-6" />}
        title={t('none.title')}
        text={t('none.text')}
      >
        <Link href="/profile" className={buttonVariants({ variant: 'outline' })}>
          {t('back')}
        </Link>
      </StateCard>
    </Stagger>
  )
}

/**
 * The member's season squad (ADR-0008): its team and leaders, the mix of roles, and every player
 * numbered, captain first, the member's own row picked out in match gold as on the team sheet.
 */
export function MySquadView({ squad, isPreview }: MySquadViewProps) {
  const t = useTranslations('profile.squad')
  const tProfile = useTranslations('profile')
  if (!squad) return <NoSquad isPreview={isPreview} />

  return (
    <Stagger className="flex flex-col gap-6 pb-[max(2rem,env(safe-area-inset-bottom))]">
      <ScreenHeader
        eyebrow={t('eyebrow', { season: squad.season })}
        title={squad.name}
        back={{ href: '/profile', label: t('back') }}
        previewNote={isPreview ? tProfile('preview') : undefined}
      />
      <section aria-label={t('card')} className="flex flex-col gap-4 surface-card p-5">
        <SquadLeaders squad={squad} />
        <RoleMix players={squad.players} />
      </section>
      <section aria-labelledby="squad-players" className="flex flex-col gap-2">
        <h2
          id="squad-players"
          className="inline-flex items-center gap-2 font-display text-sm font-bold tracking-[0.15em] text-text-muted uppercase"
        >
          <UsersRound aria-hidden="true" className="size-4" />
          {t('playerCount', { count: squad.players.length })}
        </h2>
        <ol className="divide-y divide-border-default overflow-hidden surface-card">
          {squad.players.map((mate, index) => (
            <PlayerRow
              key={mate.id}
              mate={mate}
              number={index + 1}
              isStandingIn={squad.isViceCaptainStandingIn}
            />
          ))}
        </ol>
      </section>
    </Stagger>
  )
}
