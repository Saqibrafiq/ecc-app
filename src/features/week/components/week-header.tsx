import { Sparkles } from 'lucide-react'
import { useFormatter, useTranslations } from 'next-intl'

import { toDisplayDate } from '@/shared/lib/display-date'

import type { MyWeek } from '../types'

export type WeekHeaderProps = {
  week: MyWeek
  memberName: string
  isPreview: boolean
}

/** Greeting, the member's team and the week's dates. */
export function WeekHeader({ week, memberName, isPreview }: WeekHeaderProps) {
  const t = useTranslations('week')
  const format = useFormatter()
  const first = week.days[0]
  const last = week.days.at(-1)
  const dayMonth = { day: 'numeric', month: 'short' } as const
  const squads = format.list(week.ownSquads.map((squad) => squad.name))

  return (
    <header className="flex flex-col gap-3">
      {isPreview && (
        <p className="inline-flex items-center gap-1.5 self-start rounded-full border border-accent-practice/40 bg-accent-practice/10 px-3 py-1 text-xs font-semibold text-accent-practice">
          <Sparkles aria-hidden="true" className="size-3.5" />
          {t('preview', {
            date: format.dateTime(toDisplayDate(week.today), {
              weekday: 'long',
              day: 'numeric',
              month: 'long',
            }),
          })}
        </p>
      )}
      <div className="flex flex-col gap-1">
        <span className="font-display text-sm font-semibold tracking-[0.18em] text-accent-match uppercase">
          {first && last
            ? t('teamWeek', {
                team: squads,
                from: format.dateTime(toDisplayDate(first.date), dayMonth),
                to: format.dateTime(toDisplayDate(last.date), dayMonth),
              })
            : squads}
        </span>
        <h1 className="font-display text-4xl leading-none font-bold">
          {t('greeting', { name: memberName.split(' ')[0] ?? memberName })}
        </h1>
        <p className="text-sm text-text-muted">{t('subtitle')}</p>
      </div>
    </header>
  )
}
