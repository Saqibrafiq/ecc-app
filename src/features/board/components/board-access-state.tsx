import { SearchX, ShieldAlert } from 'lucide-react'
import { useTranslations } from 'next-intl'

import { Link } from '@/i18n/navigation'
import { cn } from '@/shared/lib/cn'
import { buttonVariants } from '@/shared/ui/button-variants'
import { StateCard } from '@/shared/ui/state-card'

export type BoardAccessStateProps = {
  /** Not on the Board, no such match of a club team, or no such competition of the season. */
  kind: 'not-board' | 'not-found' | 'competition-not-found'
}

const LINK_CLASS = cn(buttonVariants({ variant: 'outline' }), 'w-full')

/** Each state's strings (under `board`) and the way back. */
const STATES = {
  'not-board': { keys: 'notBoard', href: '/' },
  'not-found': { keys: 'notFound', href: '/board' },
  'competition-not-found': { keys: 'seasonSquads.notFound', href: '/board/season-squads' },
} as const

/** Why a Board screen is not shown, with the way back. */
export function BoardAccessState({ kind }: BoardAccessStateProps) {
  const t = useTranslations('board')
  const { keys, href } = STATES[kind]
  return (
    <StateCard
      headingLevel={1}
      icon={
        kind === 'not-board' ? (
          <ShieldAlert aria-hidden="true" className="size-5" />
        ) : (
          <SearchX aria-hidden="true" className="size-5" />
        )
      }
      title={t(`${keys}.title`)}
      text={t(`${keys}.text`)}
    >
      <Link href={href} className={LINK_CLASS}>
        {t(`${keys}.back`)}
      </Link>
    </StateCard>
  )
}
