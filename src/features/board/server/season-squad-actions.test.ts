import { beforeEach, describe, expect, it, type Mock, vi } from 'vitest'

import type { BoardAccess } from './board-access'

type Mocks = { access: BoardAccess; request: Mock; logError: Mock; notify: Mock }

const mocks = vi.hoisted<Mocks>(() => ({
  access: { kind: 'board', actor: { token: 'jwt', squadIds: [], teamIds: [], isAdmin: true } },
  request: vi.fn(),
  logError: vi.fn(),
  notify: vi.fn(),
}))

vi.mock('server-only', () => ({}))
vi.mock('@/shared/lib/log', () => ({ logError: mocks.logError }))
vi.mock('@/shared/config/env', () => ({ getServerEnv: () => ({}) }))
vi.mock('@/shared/backend/client', async () => {
  const actual = await vi.importActual<typeof BackendClient>('@/shared/backend/client')
  return {
    BackendError: actual.BackendError,
    isAccessError: actual.isAccessError,
    backendRequest: mocks.request,
  }
})
vi.mock('@/features/jobs', () => ({ sendDueNotificationsSoon: mocks.notify }))
vi.mock('./board-access', () => ({ getBoardAccess: () => Promise.resolve(mocks.access) }))

import type * as BackendClient from '@/shared/backend/client'

const { BackendError } = await import('@/shared/backend/client')
const { saveSeasonSquadAction } = await import('./season-squad-actions')

const DRAFT = {
  competitionId: 4,
  teamId: 14,
  playerIds: [113, 7, 113],
  captainId: 113,
  viceCaptainId: 7,
  isViceCaptainStandingIn: true,
}
const BODY = {
  competition: 4,
  team: 14,
  players: [113, 7],
  captain: 113,
  viceCaptain: 7,
  isViceCaptainStandingIn: true,
}

type Call = {
  path: string
  method?: string
  body?: unknown
  schema: { parse: (v: unknown) => unknown }
}
const calls = () => mocks.request.mock.calls.map(([call]) => call as Call)

/** The backend: the competition's stored squad (or none), then the write. */
function backend(existing: object[]) {
  mocks.request.mockImplementation(({ method = 'GET', schema }: Call) =>
    Promise.resolve(method === 'GET' ? schema.parse({ docs: existing }) : {}),
  )
}

beforeEach(() => {
  vi.clearAllMocks()
  mocks.access = {
    kind: 'board',
    actor: { token: 'jwt', squadIds: [], teamIds: [], isAdmin: true },
  }
})

describe('saveSeasonSquadAction', () => {
  it("creates the competition's squad as the admin, each player once", async () => {
    backend([])

    await expect(saveSeasonSquadAction(DRAFT)).resolves.toEqual({ status: 'saved' })
    expect(calls()[1]).toMatchObject({
      method: 'POST',
      path: '/season-squads',
      auth: { as: 'member', token: 'jwt' },
      body: BODY,
    })
    // The players put in it hear now.
    expect(mocks.notify).toHaveBeenCalledOnce()
  })

  it('updates the stored squad', async () => {
    backend([{ id: 2, competition: 4 }])

    await saveSeasonSquadAction(DRAFT)

    expect(calls()[1]).toMatchObject({ method: 'PATCH', path: '/season-squads/2', body: BODY })
  })

  it('removes the stored squad when the Board takes every player out of it', async () => {
    backend([{ id: 2, competition: 4 }])
    const empty = { ...DRAFT, playerIds: [], captainId: null, viceCaptainId: null }

    await expect(saveSeasonSquadAction(empty)).resolves.toEqual({ status: 'removed' })
    expect(calls()[1]).toMatchObject({
      method: 'DELETE',
      path: '/season-squads/2',
      auth: { as: 'member', token: 'jwt' },
    })
    // Nobody was placed: there is nothing to tell.
    expect(mocks.notify).not.toHaveBeenCalled()
  })

  it('removes nothing for a squad that was never stored, and still reports it removed', async () => {
    backend([])

    await expect(
      saveSeasonSquadAction({
        ...DRAFT,
        teamId: null,
        playerIds: [],
        captainId: null,
        viceCaptainId: null,
      }),
    ).resolves.toEqual({ status: 'removed' })
    expect(calls().map((call) => call.method ?? 'GET')).toEqual(['GET'])
  })

  it('refuses bad input and a squad that breaks the rules, without asking the backend', async () => {
    await expect(saveSeasonSquadAction({ competitionId: 'x' })).resolves.toEqual({
      status: 'invalid',
    })
    await expect(saveSeasonSquadAction({ ...DRAFT, viceCaptainId: 113 })).resolves.toEqual({
      status: 'invalid',
    })
    expect(mocks.request).not.toHaveBeenCalled()
  })

  it("passes on the website's reason for refusing a squad", async () => {
    mocks.request
      .mockResolvedValueOnce({ docs: [] })
      .mockRejectedValueOnce(new BackendError(400, 'Jimmy Joshi is already in another squad.'))

    await expect(saveSeasonSquadAction(DRAFT)).resolves.toEqual({
      status: 'refused',
      reason: 'Jimmy Joshi is already in another squad.',
    })
  })

  it('is for the Board only, and logs other failures', async () => {
    mocks.access = { kind: 'not-board' }
    await expect(saveSeasonSquadAction(DRAFT)).resolves.toEqual({ status: 'unauthorized' })

    mocks.access = {
      kind: 'board',
      actor: { token: 'jwt', squadIds: [], teamIds: [], isAdmin: true },
    }
    mocks.request.mockRejectedValueOnce(new BackendError(403, 'Forbidden'))
    await expect(saveSeasonSquadAction(DRAFT)).resolves.toEqual({ status: 'unauthorized' })

    mocks.request.mockRejectedValueOnce(new Error('down'))
    await expect(saveSeasonSquadAction(DRAFT)).resolves.toEqual({ status: 'error' })
    expect(mocks.logError).toHaveBeenCalledWith('Saving a season squad failed', expect.any(Error))
  })
})
