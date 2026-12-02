import type { Metadata } from 'next'
import { getLocale, getTranslations } from 'next-intl/server'

import { getCurrentMember, SignInForm, SignInHero, signInAction } from '@/features/auth'
import { redirect } from '@/i18n/navigation'

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('signIn')
  return { title: t('submit') }
}

export default async function LoginPage() {
  // Already signed in: straight to the week.
  if (await getCurrentMember()) {
    redirect({ href: '/', locale: await getLocale() })
  }

  return (
    <div className="relative isolate min-h-dvh overflow-hidden">
      {/* Two slow, blurred lights in the club colours; still under reduced motion. */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10">
        <div className="absolute -top-32 -left-24 size-80 animate-drift rounded-full bg-accent-match/20 blur-3xl" />
        <div className="absolute -right-28 bottom-0 size-96 animate-drift-slow rounded-full bg-accent-practice/15 blur-3xl" />
      </div>
      <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col justify-center gap-8 px-5 py-10">
        <SignInHero />
        <SignInForm signIn={signInAction} />
      </main>
    </div>
  )
}
