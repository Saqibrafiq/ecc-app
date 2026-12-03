import type { Metadata } from 'next'
import { getTranslations } from 'next-intl/server'

import { redirectToSignIn } from '@/features/auth'
import { getMyProfile, MySquadView } from '@/features/profile'
import { PageMain } from '@/shared/ui/page-main'

import { AppNav } from '../../app-nav'

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('metadata')
  return { title: t('mySquadTitle') }
}

// The signed-in member's own squad: rendered per request.
export const dynamic = 'force-dynamic'

export default async function MySquadPage() {
  const result = await getMyProfile()
  if (result.kind === 'signed-out') return redirectToSignIn()

  return (
    <>
      <PageMain>
        <MySquadView squad={result.profile.squad} isPreview={result.isPreview} />
      </PageMain>
      <AppNav />
    </>
  )
}
