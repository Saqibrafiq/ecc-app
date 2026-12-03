import { beforeEach, describe, expect, it, vi } from 'vitest'

import type { Member } from '@/features/auth'
import type { SeasonSquad } from '@/features/week'

type Mocks = {
  member: Member | null
  token: string | null
  squads: SeasonSquad[]
  seasons: string[]
}

const mocks = vi.hoisted<Mocks>(() => ({ member: null, token: 'jwt', squads: [], seasons: [] }))

vi.mock('server-only', () => ({}))
vi.mock('@/features/auth', () => ({
  getCurrentMember: () => Promise.resolve(mocks.member),
  getSessionToken: () => Promise.resolve(mocks.token),
}))
vi.mock('@/shared/lib/clock', () => ({ getNow: () => new Date('2027-03-10T12:00:00Z') }))
vi.mock('@/features/week', async () => ({
  ...(await vi.importActual<typeof Week>('@/features/week')),
  getSeasonSquads: (_auth: unknown, season: string) => {
    mocks.seasons.push(season)
    return Promise.resolve(mocks.squads)
  },
}))

import type * as Week from '@/features/week'

const { canManagePractice, canManageSquad, getTeamAccess } = await import('./team-access')

const MEMBER: Member = {
  id: 27,
  email: 'captain@example.com',
  name: 'Ali Shaan',
  role: 'captain',
  playerId: 114,
}

const seasonSquad = (id: string, overrides: Partial<SeasonSquad> = {}): SeasonSquad => ({
  squad: { id, name: `Competition ${id}` },
  team: { id: id === '4' ? '14' : '1', name: id === '4' ? 'ECC II' : 'ECC I' },
  playerIds: [114, 115],
  captainId: null,
  viceCaptainId: null,
  isViceCaptainStandingIn: false,
  ...overrides,
})

beforeEach(() => {
  mocks.member = MEMBER
  mocks.token = 'jwt'
  mocks.squads = [seasonSquad('3', { captainId: 114 }), seasonSquad('4', { captainId: 115 })]
  mocks.seasons = []
})

describe('getTeamAccess', () => {
  it("lets a captain in for this season's squad they lead", async () => {
    await expect(getTeamAccess()).resolves.toEqual({
      kind: 'allowed',
      actor: { token: 'jwt', squadIds: ['3'], teamIds: ['1'], isAdmin: false },
    })
    expect(mocks.seasons).toEqual(['2027'])
  })

  it('lets a vice-captain in only while the Board has them stand in', async () => {
    mocks.squads = [seasonSquad('3', { captainId: 115, viceCaptainId: 114 })]
    await expect(getTeamAccess()).resolves.toEqual({ kind: 'not-captain' })

    mocks.squads = [
      seasonSquad('3', { captainId: 115, viceCaptainId: 114, isViceCaptainStandingIn: true }),
    ]
    await expect(getTeamAccess()).resolves.toEqual({
      kind: 'allowed',
      actor: { token: 'jwt', squadIds: ['3'], teamIds: ['1'], isAdmin: false },
    })
  })

  it("names a team once for a captain of both its squads (ECC I's 50 and T20)", async () => {
    mocks.squads = [seasonSquad('3', { captainId: 114 }), seasonSquad('1', { captainId: 114 })]
    await expect(getTeamAccess()).resolves.toMatchObject({
      actor: { squadIds: ['3', '1'], teamIds: ['1'] },
    })
  })

  it('lets an admin in for every squad, without reading the squads', async () => {
    mocks.member = { ...MEMBER, role: 'admin' }
    await expect(getTeamAccess()).resolves.toEqual({
      kind: 'allowed',
      actor: { token: 'jwt', squadIds: [], teamIds: [], isAdmin: true },
    })
    expect(mocks.seasons).toEqual([])
  })

  it('keeps out members who lead no squad, and accounts without a player', async () => {
    mocks.squads = [seasonSquad('3', { captainId: 115 })]
    await expect(getTeamAccess()).resolves.toEqual({ kind: 'not-captain' })

    mocks.member = { ...MEMBER, playerId: null }
    await expect(getTeamAccess()).resolves.toEqual({ kind: 'not-captain' })
  })

  it('needs a session', async () => {
    mocks.member = null
    await expect(getTeamAccess()).resolves.toEqual({ kind: 'signed-out' })

    mocks.member = MEMBER
    mocks.token = null
    await expect(getTeamAccess()).resolves.toEqual({ kind: 'signed-out' })
  })
})

describe('canManageSquad', () => {
  it('allows a captain the squad they lead and an admin any squad', () => {
    const captain = { token: 't', squadIds: ['3'], teamIds: ['1'], isAdmin: false }

    expect(canManageSquad(captain, '3')).toBe(true)
    expect(canManageSquad(captain, '4')).toBe(false)
    expect(canManageSquad(captain, undefined)).toBe(false)
    expect(canManageSquad({ token: 't', squadIds: [], teamIds: [], isAdmin: true }, '4')).toBe(true)
  })
})

describe('canManagePractice', () => {
  it("allows a captain their team's practice only, and an admin every practice", () => {
    const captain = { token: 't', squadIds: ['4'], teamIds: ['14'], isAdmin: false }

    expect(canManagePractice(captain, '14')).toBe(true)
    expect(canManagePractice(captain, '1')).toBe(false)
    expect(canManagePractice(captain, null)).toBe(false)
    expect(canManagePractice({ token: 't', squadIds: [], teamIds: [], isAdmin: true }, '1')).toBe(
      true,
    )
  })
})
