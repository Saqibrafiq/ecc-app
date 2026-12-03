import { useTranslations } from 'next-intl'

import type { MySquad } from '../types'

export type SquadLeadersProps = {
  squad: MySquad
}

/** Who leads the squad and its team: the captain, and the vice-captain who may stand in. */
export function SquadLeaders({ squad }: SquadLeadersProps) {
  const t = useTranslations('profile.squad')

  return (
    <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-sm">
      <dt className="text-text-muted">{t('team')}</dt>
      <dd className="font-semibold">{squad.teamName}</dd>
      {squad.captainName && (
        <>
          <dt className="text-text-muted">{t('captain')}</dt>
          <dd className="font-semibold">{squad.captainName}</dd>
        </>
      )}
      {squad.viceCaptainName && (
        <>
          <dt className="text-text-muted">{t('viceCaptain')}</dt>
          <dd className="font-semibold">
            {squad.viceCaptainName}
            {squad.isViceCaptainStandingIn && (
              <span className="ml-2 text-xs font-bold tracking-wide text-accent-match uppercase">
                {t('standingIn')}
              </span>
            )}
          </dd>
        </>
      )}
    </dl>
  )
}
