'use client'

import { motion } from 'motion/react'
import type { ReactNode } from 'react'

import { Link, usePathname } from '@/i18n/navigation'
import { cn } from '@/shared/lib/cn'

export type BottomNavItem = {
  href: string
  label: string
  icon: ReactNode
  /** Not built yet: shown, but not a link. */
  isComingSoon?: boolean
  /** Further pages that belong to this item, e.g. the season beside the week. */
  alsoCurrentOn?: readonly string[]
}

export type BottomNavProps = {
  label: string
  items: readonly BottomNavItem[]
  comingSoonLabel: string
}

const SPRING = { type: 'spring', stiffness: 500, damping: 40 } as const
const ITEM_CLASS =
  'relative flex min-h-13 flex-col items-center justify-center gap-1 rounded-2xl text-xs font-semibold'

/** The week is current only on itself; any other item also on its sub-pages (e.g. a check-in). */
function isOnPage(pathname: string, href: string): boolean {
  if (href === '/') return pathname === '/'
  return pathname === href || pathname.startsWith(`${href}/`)
}

function isCurrentPage(pathname: string, item: BottomNavItem): boolean {
  return [item.href, ...(item.alsoCurrentOn ?? [])].some((href) => isOnPage(pathname, href))
}

/**
 * The app's main navigation, a floating bar at the bottom edge where the thumb rests. The current
 * page's pill glides between items (one shared Motion layout element).
 */
export function BottomNav({ label, items, comingSoonLabel }: BottomNavProps) {
  const pathname = usePathname()

  return (
    <nav
      aria-label={label}
      className="fixed inset-x-0 bottom-0 z-30 px-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]"
    >
      <ul
        className="mx-auto grid max-w-md gap-1 rounded-3xl border border-border-default bg-surface-card/85 p-1.5 shadow-[0_18px_40px_-16px_oklch(0.08_0.04_268/0.8)] backdrop-blur-xl"
        style={{ gridTemplateColumns: `repeat(${String(items.length)}, minmax(0, 1fr))` }}
      >
        {items.map((item) => {
          const isCurrent = isCurrentPage(pathname, item)
          return (
            <li key={item.href}>
              {item.isComingSoon ? (
                <span aria-disabled="true" className={cn(ITEM_CLASS, 'text-text-muted opacity-60')}>
                  {item.icon}
                  <span>{item.label}</span>
                  <span className="sr-only">({comingSoonLabel})</span>
                </span>
              ) : (
                <Link
                  href={item.href}
                  aria-current={isCurrent ? 'page' : undefined}
                  className={cn(
                    ITEM_CLASS,
                    'transition-colors duration-150',
                    isCurrent ? 'text-accent-match' : 'text-text-muted hover:text-text-default',
                  )}
                >
                  {isCurrent && (
                    <motion.span
                      layoutId="bottom-nav-current"
                      transition={SPRING}
                      aria-hidden="true"
                      className="absolute inset-0 rounded-2xl bg-accent-match/15"
                    />
                  )}
                  <span className="relative">{item.icon}</span>
                  <span className="relative">{item.label}</span>
                </Link>
              )}
            </li>
          )
        })}
      </ul>
    </nav>
  )
}
