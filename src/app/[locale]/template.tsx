'use client'

import { motion } from 'motion/react'
import type { ReactNode } from 'react'

/**
 * Each screen fades in on navigation. Opacity only: a transform here would make the fixed bottom
 * navigation position itself against this wrapper while it moves. Content rises in on its own.
 */
const ENTER = { duration: 0.2, ease: 'easeOut' } as const

export default function LocaleTemplate({ children }: { children: ReactNode }) {
  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={ENTER}>
      {children}
    </motion.div>
  )
}
