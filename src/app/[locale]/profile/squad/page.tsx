import type { Metadata } from 'next'
import { getTranslations } from 'next-intl/server'

import { redirectToSignIn } from '@/features/auth'
import { findMySquad, getMyProfile, MySquadView } from '@/features/profile'
import { PageMain } from '@/shared/ui/page-main'

import { AppNav } from '../../app-nav'
import { parseRouteId } from '../../route-id'

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('metadata')
  return { title: t('mySquadTitle') }
}

// The signed-in member's own squad: rendered per request.
export const dynamic = 'force-dynamic'

export default async function MySquadPage({ searchParams }: PageProps<'/[locale]/profile/squad'>) {
  const { squad } = await searchParams
  const squadId = typeof squad === 'string' ? parseRouteId(squad) : null
  const result = await getMyProfile()
  if (result.kind === 'signed-out') return redirectToSignIn()

  return (
    <>
      <PageMain>
        <MySquadView
          squad={findMySquad(result.profile.squads, squadId === null ? null : String(squadId))}
          isPreview={result.isPreview}
        />
      </PageMain>
      <AppNav />
    </>
  )
}
