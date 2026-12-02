import type { SVGProps } from 'react'

import { cn } from '@/shared/lib/cn'

/** A player's role in the side, as the club website records it. */
export const PLAYING_ROLES = ['batter', 'bowler', 'all-rounder', 'wicketkeeper'] as const
export type PlayingRole = (typeof PLAYING_ROLES)[number]

export type RoleIconProps = {
  kind: PlayingRole
  /** Read out instead of the drawing, e.g. "Batter". */
  label: string
  className?: string
}

/** A cricket bat: blade and handle. */
function Bat(props: SVGProps<SVGSVGElement>) {
  return (
    <svg {...props}>
      <path d="M13 4l7 7-8.5 8.5a2.1 2.1 0 0 1-3 0l-4-4a2.1 2.1 0 0 1 0-3z" />
      <path d="M6.6 17.4 3 21" />
    </svg>
  )
}

/** A cricket ball with its seam. */
function Ball(props: SVGProps<SVGSVGElement>) {
  return (
    <svg {...props}>
      <circle cx="12" cy="12" r="8.5" />
      <path d="M8.5 4.3c1.6 2.2 2.4 4.8 2.4 7.7s-.8 5.5-2.4 7.7" />
      <path d="M15.5 4.3c-1.6 2.2-2.4 4.8-2.4 7.7s.8 5.5 2.4 7.7" />
    </svg>
  )
}

/** Bat and ball: an all-rounder does both. */
function BatAndBall(props: SVGProps<SVGSVGElement>) {
  return (
    <svg {...props}>
      <path d="M10 2.5l5 5-6.2 6.2a1.6 1.6 0 0 1-2.2 0l-2.8-2.8a1.6 1.6 0 0 1 0-2.2z" />
      <path d="M5 15 2.5 17.5" />
      <circle cx="17" cy="17" r="4.5" />
      <path d="M15.2 13c.8 1.2 1.2 2.5 1.2 4s-.4 2.8-1.2 4" />
    </svg>
  )
}

/** The wicket: three stumps with the bails on top, the keeper's place. */
function Wicket(props: SVGProps<SVGSVGElement>) {
  return (
    <svg {...props}>
      <path d="M7 7.5V21" />
      <path d="M12 7.5V21" />
      <path d="M17 7.5V21" />
      <path d="M6.5 5h5" />
      <path d="M12.5 5h5" />
    </svg>
  )
}

const DRAWINGS = {
  batter: Bat,
  bowler: Ball,
  'all-rounder': BatAndBall,
  wicketkeeper: Wicket,
} as const

/**
 * A player's role at a glance: bat (batter), ball (bowler), bat and ball (all-rounder), wicket
 * (wicketkeeper). Drawn like the app's other icons (24 px grid, 2 px round strokes, current colour)
 * and announced by its label.
 */
export function RoleIcon({ kind, label, className }: RoleIconProps) {
  const Drawing = DRAWINGS[kind]
  return (
    <Drawing
      role="img"
      aria-label={label}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={cn('size-5 shrink-0', className)}
    />
  )
}
