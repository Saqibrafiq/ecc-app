import type { Metadata } from 'next'
import { getTranslations } from 'next-intl/server'

import { redirectToSignIn } from '@/features/auth'
import {
  BoardAccessState,
  getBoardSeasonSquads,
  saveSeasonSquadAction,
  SeasonSquadEditor,
} from '@/features/board'
import { PageMain } from '@/shared/ui/page-main'

import { parseRouteId } from '../../../route-id'

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('metadata')
  return { title: t('seasonSquadTitle') }
}

export const dynamic = 'force-dynamic'

export default async function SeasonSquadPage({
  params,
}: PageProps<'/[locale]/board/season-squads/[competitionId]'>) {
  const competitionId = parseRouteId((await params).competitionId)
  const result = await getBoardSeasonSquads()
  if (result.kind === 'signed-out') return redirectToSignIn()
  if (result.kind === 'not-board') {
    return (
      <PageMain hasNav={false}>
        <BoardAccessState kind="not-board" />
      </PageMain>
    )
  }

  const squad = result.overview.squads.find((entry) => entry.competitionId === competitionId)
  return (
    <PageMain hasNav={false}>
      {squad ? (
        <SeasonSquadEditor
          // A fresh editor per stored squad, so a refresh after saving starts from the saved state.
          key={JSON.stringify(squad)}
          overview={result.overview}
          squad={squad}
          isPreview={result.isPreview}
          save={result.isPreview ? undefined : saveSeasonSquadAction}
        />
      ) : (
        <BoardAccessState kind="competition-not-found" />
      )}
    </PageMain>
  )
}
