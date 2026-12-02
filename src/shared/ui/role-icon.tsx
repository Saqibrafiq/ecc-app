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

/** A cricket bat at an angle: a wide blade with a rounded toe, a thin handle and its grip. */
function Bat(props: SVGProps<SVGSVGElement>) {
  return (
    <svg {...props}>
      <g transform="rotate(45 12 12)">
        <rect x="9" y="8.5" width="6" height="14" rx="2.5" />
        <path d="M12 8.5V1.5" />
        <path d="M10.75 4h2.5" />
      </g>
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
      <g transform="rotate(45 8.5 9.5)">
        <rect x="6.5" y="7" width="4" height="10" rx="1.75" />
        <path d="M8.5 7V2" />
      </g>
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
