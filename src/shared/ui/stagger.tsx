'use client'

import { motion, type Variants } from 'motion/react'
import { Children, isValidElement, type ReactNode } from 'react'

import { cn } from '@/shared/lib/cn'

export type StaggerProps = {
  children: ReactNode
  className?: string
}

/** The sections settle one after another; the whole screen is in place within about 300 ms. */
const CONTAINER: Variants = { shown: { transition: { staggerChildren: 0.04 } } }
const ITEM: Variants = {
  hidden: { opacity: 0, y: 12 },
  shown: { opacity: 1, y: 0, transition: { duration: 0.24, ease: [0.22, 1, 0.36, 1] } },
}

/**
 * A screen's sections rising in one after another. Under reduced motion only the fade remains
 * (MotionProvider). Empty children (conditional sections) are skipped.
 */
export function Stagger({ children, className }: StaggerProps) {
  return (
    <motion.div initial="hidden" animate="shown" variants={CONTAINER} className={className}>
      {Children.toArray(children).map((child, index) => (
        <motion.div
          key={isValidElement(child) && child.key !== null ? child.key : index}
          variants={ITEM}
          className={cn('min-w-0')}
        >
          {child}
        </motion.div>
      ))}
    </motion.div>
  )
}
