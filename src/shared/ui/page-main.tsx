import type { ReactNode } from 'react'

import { cn } from '@/shared/lib/cn'

export type PageMainProps = {
  children: ReactNode
  /** Leaves room for the bottom navigation; task screens (a check-in) have none. */
  hasNav?: boolean
}

/**
 * Room below the content for the floating navigation: its bar (about 4.5rem with its gap) plus
 * the home indicator's inset, so the last line never sits under the bar's blurred glass.
 */
const NAV_CLEARANCE = 'pb-[calc(6rem+max(0.75rem,env(safe-area-inset-bottom)))]'

/** A screen's main landmark: phone width, clear of the notch, and of the navigation if shown. */
export function PageMain({ children, hasNav = true }: PageMainProps) {
  return (
    <main
      className={cn(
        'mx-auto flex w-full max-w-md flex-col gap-6 px-4 pt-[max(1.25rem,env(safe-area-inset-top))]',
        hasNav ? NAV_CLEARANCE : 'pb-0',
      )}
    >
      {children}
    </main>
  )
}
