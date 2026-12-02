'use client'

import { motion } from 'motion/react'
import Image from 'next/image'
import { useTranslations } from 'next-intl'

import crest from '@/shared/assets/ecc-logo.png'

const CREST_SPRING = { type: 'spring', stiffness: 260, damping: 18, delay: 0.05 } as const
const RISE = (delay: number) => ({ duration: 0.35, delay, ease: [0.22, 1, 0.36, 1] }) as const

/** The club's crest in a soft glow, then who the app is for and how to sign in. */
export function SignInHero() {
  const t = useTranslations('signIn')

  return (
    <div className="flex flex-col items-center gap-5 text-center">
      <motion.div
        initial={{ opacity: 0, scale: 0.6, rotate: -8 }}
        animate={{ opacity: 1, scale: 1, rotate: 0 }}
        transition={CREST_SPRING}
        className="relative"
      >
        <span
          aria-hidden="true"
          className="absolute inset-0 -z-10 scale-150 rounded-full bg-accent-match/25 blur-2xl"
        />
        <Image
          src={crest}
          alt={t('crest')}
          width={96}
          height={123}
          priority
          className="drop-shadow-[0_10px_24px_oklch(0.08_0.04_268/0.6)]"
        />
      </motion.div>
      <div className="flex flex-col gap-2">
        <motion.span
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={RISE(0.15)}
          className="font-display text-sm font-semibold tracking-[0.2em] text-accent-match uppercase"
        >
          {t('eyebrow')}
        </motion.span>
        <motion.h1
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={RISE(0.22)}
          className="font-display text-5xl leading-none font-bold"
        >
          {t('title')}
        </motion.h1>
        <motion.p
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={RISE(0.29)}
          className="text-balance text-text-muted"
        >
          {t('intro')}
        </motion.p>
      </div>
    </div>
  )
}
