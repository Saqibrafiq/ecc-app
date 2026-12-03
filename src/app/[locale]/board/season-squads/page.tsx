import type { Metadata } from 'next'
import { getTranslations } from 'next-intl/server'

import { redirectToSignIn } from '@/features/auth'
import { BoardAccessState, getBoardSeasonSquads, SeasonSquadsView } from '@/features/board'
import { PageMain } from '@/shared/ui/page-main'

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('metadata')
  return { title: t('seasonSquadsTitle') }
}

// The squads as the Board left them: rendered per request.
export const dynamic = 'force-dynamic'

export default async function SeasonSquadsPage() {
  const result = await getBoardSeasonSquads()
  if (result.kind === 'signed-out') return redirectToSignIn()

  return (
    <PageMain hasNav={false}>
      {result.kind === 'season-squads' ? (
        <SeasonSquadsView overview={result.overview} isPreview={result.isPreview} />
      ) : (
        <BoardAccessState kind={result.kind} />
      )}
    </PageMain>
  )
}
