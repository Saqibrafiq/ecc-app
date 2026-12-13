import { useTranslations } from 'next-intl'
import { BadgeCheck, Mail, Shield, UserRound } from 'lucide-react'
import type { ReactNode } from 'react'

import { signOutAction } from '@/features/auth'
import { Stagger } from '@/shared/ui/stagger'
import { ScreenHeader } from '@/shared/ui/screen-header'

import type { ProfileResult } from '../server/queries'
import type { Profile } from '../types'
import { LanguageSwitch } from './language-switch'
import { MySquadCard } from './my-squad-card'
import { SignOutForm } from './sign-out-form'

export type ProfileViewProps = {
  result: Exclude<ProfileResult, { kind: 'signed-out' }>
  /** This device's notifications setting, composed by the route (the notifications feature). */
  notifications: ReactNode
}

function Section({ id, title, children }: { id: string; title: string; children: ReactNode }) {
  return (
    <section aria-labelledby={id} className="flex flex-col gap-3">
      <h2
        id={id}
        className="font-display text-sm font-bold tracking-[0.15em] text-text-muted uppercase"
      >
        {title}
      </h2>
      {children}
    </section>
  )
}

/** The Board, the captain of the squads the member leads (ADR-0008), or a player. */
function useRoleLabel(profile: Profile): string {
  const t = useTranslations('profile.role')
  if (profile.role === 'admin') return t('admin')
  if (profile.captainOfName) return t('captainOf', { team: profile.captainOfName })
  // The account's old captain role makes nobody a captain: only a season squad does.
  return t('player')
}

/** Who the member is, their language and notifications, and signing out. */
export function ProfileView({ result, notifications }: ProfileViewProps) {
  const t = useTranslations('profile')
  const { profile, isPreview } = result
  const role = useRoleLabel(profile)

  return (
    <Stagger className="flex flex-col gap-6">
      <ScreenHeader
        eyebrow={t('eyebrow')}
        title={t('title')}
        previewNote={isPreview ? t('preview') : undefined}
      />

      <section aria-label={t('card')} className="flex flex-col gap-3 surface-card p-5">
        <p className="font-display text-3xl leading-tight font-bold text-balance">{profile.name}</p>
        <div className="flex flex-wrap gap-2">
          {role && (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-accent-practice/15 px-3 py-1 text-sm font-semibold text-accent-practice">
              <BadgeCheck aria-hidden="true" className="size-4" />
              {role}
            </span>
          )}
        </div>
        <p className="inline-flex items-center gap-2 text-sm text-text-muted">
          <UserRound aria-hidden="true" className="size-4 shrink-0" />
          {profile.playerName ? t('player', { name: profile.playerName }) : t('unlinked')}
        </p>
      </section>

      {/* An account without a player is in no squad: its card already says so. */}
      {profile.playerName && (
        <Section id="profile-squad" title={t('squad.cards', { count: profile.squads.length })}>
          {profile.squads.length > 0 ? (
            <ul className="flex flex-col gap-3">
              {profile.squads.map((squad) => (
                <li key={squad.id}>
                  <MySquadCard squad={squad} />
                </li>
              ))}
            </ul>
          ) : (
            <p className="flex items-start gap-3 surface-card p-4 text-sm text-text-muted">
              <Shield aria-hidden="true" className="mt-0.5 size-5 shrink-0" />
              {t('squad.none.text')}
            </p>
          )}
        </Section>
      )}

      <Section id="profile-language" title={t('language.title')}>
        <LanguageSwitch />
      </Section>

      <Section id="profile-notifications" title={t('notifications.title')}>
        {notifications}
      </Section>

      <Section id="profile-account" title={t('account.title')}>
        <div className="flex flex-col gap-3 surface-card p-4">
          <p className="flex items-start gap-3">
            <Mail aria-hidden="true" className="mt-0.5 size-5 shrink-0 text-text-muted" />
            <span className="flex min-w-0 flex-col">
              <span className="text-xs font-semibold text-text-muted">{t('account.email')}</span>
              <span className="break-all">{profile.email}</span>
            </span>
          </p>
          {!isPreview && <SignOutForm signOut={signOutAction} label={t('account.signOut')} />}
        </div>
      </Section>
    </Stagger>
  )
}
