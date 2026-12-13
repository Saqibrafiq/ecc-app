import { CircleAlert, Trophy, UsersRound } from 'lucide-react'
import { useTranslations } from 'next-intl'

import { Link } from '@/i18n/navigation'
import { cn } from '@/shared/lib/cn'
import { buttonVariants } from '@/shared/ui/button-variants'
import { ScreenHeader } from '@/shared/ui/screen-header'
import { StateCard } from '@/shared/ui/state-card'
import { Stagger } from '@/shared/ui/stagger'

import { getSquadWarnings, getUnplacedPlayerIds } from '../domain/season-squads'
import type { SeasonSquadEntry, SeasonSquadsOverview } from '../types'

export type SeasonSquadsViewProps = {
  overview: SeasonSquadsOverview
  isPreview: boolean
}

function SquadCard({
  squad,
  overview,
}: {
  squad: SeasonSquadEntry
  overview: SeasonSquadsOverview
}) {
  const t = useTranslations('board.seasonSquads')
  const nameOf = (id: number | null) =>
    overview.players.find((player) => player.id === id)?.name ?? null
  const team = overview.teams.find((item) => item.id === squad.teamId)
  const warnings = getSquadWarnings(squad)
  const captain = nameOf(squad.captainId)
  const viceCaptain = nameOf(squad.viceCaptainId)

  return (
    <li className="overflow-hidden surface-card">
      <div className="flex flex-col gap-3 px-4 py-4">
        <div className="flex items-start justify-between gap-3">
          <div className="flex min-w-0 flex-col gap-1">
            <span className="text-xs font-bold tracking-[0.15em] text-accent-match uppercase">
              {t(`format.${squad.format}`)}
            </span>
            <h2 className="font-display text-2xl leading-tight font-bold text-balance">
              {squad.competitionName}
            </h2>
          </div>
          {team && (
            <span className="shrink-0 rounded-full bg-surface-raised px-3 py-1 text-sm font-semibold">
              {team.name}
            </span>
          )}
        </div>
        {squad.isCreated && (
          <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-sm">
            <dt className="text-text-muted">{t('players')}</dt>
            <dd className="font-semibold tabular-nums">{squad.playerIds.length}</dd>
            {captain && (
              <>
                <dt className="text-text-muted">{t('captain')}</dt>
                <dd className="font-semibold">{captain}</dd>
              </>
            )}
            {viceCaptain && (
              <>
                <dt className="text-text-muted">{t('viceCaptain')}</dt>
                <dd className="font-semibold">
                  {viceCaptain}
                  {squad.isViceCaptainStandingIn && (
                    <span className="ml-2 text-xs font-bold tracking-wide text-accent-match uppercase">
                      {t('standingIn')}
                    </span>
                  )}
                </dd>
              </>
            )}
          </dl>
        )}
        {warnings.length > 0 && (
          <ul className="flex flex-col gap-1">
            {warnings.map((warning) => (
              <li
                key={warning}
                className={cn(
                  'flex items-center gap-2 text-sm font-medium',
                  warning === 'not-created' ? 'text-text-muted' : 'text-status-missed-text',
                )}
              >
                <CircleAlert aria-hidden="true" className="size-4 shrink-0" />
                {t(`warning.${warning}`)}
              </li>
            ))}
          </ul>
        )}
      </div>
      <div className="border-t border-dashed border-border-default px-4 pt-3 pb-4">
        <Link
          href={`/board/season-squads/${String(squad.competitionId)}`}
          className={cn(
            buttonVariants({ variant: squad.isCreated ? 'outline' : 'primary' }),
            'w-full',
          )}
        >
          {squad.isCreated ? t('edit') : t('create')}
        </Link>
      </div>
    </li>
  )
}

/** The Board's season squads (ADR-0008): one card per competition, with what each still lacks. */
export function SeasonSquadsView({ overview, isPreview }: SeasonSquadsViewProps) {
  const t = useTranslations('board.seasonSquads')
  const unplaced = getUnplacedPlayerIds(
    overview.players.map((player) => player.id),
    overview.squads,
  ).length

  return (
    <Stagger className="flex flex-col gap-6">
      <ScreenHeader
        eyebrow={t('eyebrow', { season: overview.season })}
        title={t('title')}
        back={{ href: '/board', label: t('back') }}
        previewNote={isPreview ? t('preview') : undefined}
      />
      {overview.squads.length === 0 ? (
        <StateCard
          icon={<Trophy aria-hidden="true" className="size-5" />}
          title={t('empty.title')}
          text={t('empty.text', { season: overview.season })}
        />
      ) : (
        <>
          <ul className="flex flex-col gap-3">
            {overview.squads.map((squad) => (
              <SquadCard key={squad.competitionId} squad={squad} overview={overview} />
            ))}
          </ul>
          <p className="flex items-center gap-2 text-sm text-text-muted">
            <UsersRound aria-hidden="true" className="size-4 shrink-0" />
            {t('unplaced', { count: unplaced })}
          </p>
        </>
      )}
    </Stagger>
  )
}
