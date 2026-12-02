import { cva } from 'class-variance-authority'

/**
 * The button look, apart from the component: a Server Component can style a link as a button
 * with it (a `'use client'` module's exports are not callable on the server). A disabled button
 * goes flat and quiet, so it never passes for one that works.
 */
export const buttonVariants = cva(
  'inline-flex items-center justify-center gap-2 rounded-xl font-semibold transition-[background-color,border-color,color,box-shadow] duration-150 disabled:cursor-not-allowed disabled:border-transparent disabled:bg-surface-raised/60 disabled:bg-none disabled:text-text-muted disabled:shadow-none',
  {
    variants: {
      variant: {
        /** The positive answer and primary actions, in the match gold. */
        primary:
          'bg-linear-to-b from-accent-match-hover to-accent-match text-text-on-accent shadow-[0_8px_20px_-10px_var(--color-accent-match)] hover:brightness-105',
        /** The other answer and secondary actions. */
        outline:
          'border border-border-strong bg-surface-raised/40 text-text-default hover:bg-surface-raised',
        /** Destructive actions, e.g. deleting a photo, always behind a confirmation. */
        danger:
          'bg-status-missed-solid text-text-on-accent shadow-[0_8px_20px_-10px_var(--color-status-missed-solid)] hover:brightness-105',
        /** Quiet actions inside a card. */
        ghost: 'text-text-muted hover:bg-surface-raised hover:text-text-default',
      },
      size: {
        md: 'min-h-11 px-4 text-base',
        lg: 'min-h-13 px-5 text-lg',
      },
    },
    defaultVariants: { variant: 'primary', size: 'md' },
  },
)
