'use client'

import { Check, Plus, Search, X } from 'lucide-react'
import { AnimatePresence, motion } from 'motion/react'
import { useTranslations } from 'next-intl'
import { useId, useMemo, useState, useTransition } from 'react'

import { useRouter } from '@/i18n/navigation'
import { cn } from '@/shared/lib/cn'
import { BottomSheet } from '@/shared/ui/bottom-sheet'
import { Button } from '@/shared/ui/button'
import { ScreenHeader } from '@/shared/ui/screen-header'
import { Switch } from '@/shared/ui/switch'

import {
  addPlayer,
  findOtherSquad,
  getDraftProblems,
  getSaveAction,
  type SaveAction,
  removePlayer,
  type SeasonSquadDraft,
  setLeader,
} from '../domain/season-squads'
import type {
  SaveSeasonSquad,
  SaveSeasonSquadResult,
  SeasonSquadEntry,
  SeasonSquadOutcome,
  SeasonSquadsOverview,
} from '../types'

export type SeasonSquadEditorProps = {
  overview: SeasonSquadsOverview
  squad: SeasonSquadEntry
  isPreview: boolean
  /** Saves on the server; without it (the preview) the squad stays in the page. */
  save?: SaveSeasonSquad
}

type Feedback = { outcome: SeasonSquadOutcome; reason?: string } | null

const POP = { type: 'spring', stiffness: 500, damping: 30 } as const
const ROW_EXIT = { opacity: 0, height: 0, transition: { duration: 0.15 } } as const
const SECTION_CLASS = 'flex flex-col gap-3 surface-card p-4'
const SECTION_TITLE_CLASS = 'font-display text-2xl font-bold'

function toDraft(squad: SeasonSquadEntry): SeasonSquadDraft {
  const { competitionId, teamId, playerIds, captainId, viceCaptainId, isViceCaptainStandingIn } =
    squad
  return { competitionId, teamId, playerIds, captainId, viceCaptainId, isViceCaptainStandingIn }
}

function isSameDraft(a: SeasonSquadDraft, b: SeasonSquadDraft) {
  return JSON.stringify(a) === JSON.stringify(b)
}

/** A captain or vice-captain toggle on a player's row: pressed while the player holds the role. */
function RoleToggle({
  label,
  name,
  isOn,
  onToggle,
}: {
  label: string
  name: string
  isOn: boolean
  onToggle: () => void
}) {
  return (
    <motion.button
      type="button"
      aria-pressed={isOn}
      aria-label={name}
      whileTap={{ scale: 0.9 }}
      onClick={onToggle}
      className={cn(
        'flex size-11 shrink-0 items-center justify-center rounded-full border-2 font-display text-sm font-bold transition-colors duration-150',
        isOn
          ? 'border-accent-match bg-accent-match text-text-on-accent'
          : 'border-border-strong text-text-muted hover:text-text-default',
      )}
    >
      <AnimatePresence initial={false} mode="popLayout">
        <motion.span
          key={String(isOn)}
          initial={{ scale: 0.6 }}
          animate={{ scale: 1, transition: POP }}
        >
          {label}
        </motion.span>
      </AnimatePresence>
    </motion.button>
  )
}

function TeamPicker({
  teams,
  teamId,
  onChange,
}: {
  teams: SeasonSquadsOverview['teams']
  teamId: number | null
  onChange: (id: number) => void
}) {
  const t = useTranslations('board.seasonSquads.editor')
  const labelId = useId()
  return (
    <section className={SECTION_CLASS} aria-labelledby={labelId}>
      <h2 id={labelId} className={SECTION_TITLE_CLASS}>
        {t('team')}
      </h2>
      <p className="text-sm text-text-muted">{t('teamHint')}</p>
      <div role="radiogroup" aria-labelledby={labelId} className="flex flex-wrap gap-2">
        {teams.map((team) => {
          const isOn = team.id === teamId
          return (
            <button
              key={team.id}
              type="button"
              role="radio"
              aria-checked={isOn}
              onClick={() => {
                onChange(team.id)
              }}
              className={cn(
                'relative min-h-11 rounded-full border px-5 font-semibold transition-colors duration-150',
                isOn ? 'border-accent-match text-text-on-accent' : 'border-border-strong',
              )}
            >
              {isOn && (
                <motion.span
                  layoutId="season-squad-team"
                  transition={POP}
                  aria-hidden="true"
                  className="absolute inset-0 rounded-full bg-accent-match"
                />
              )}
              <span className="relative">{team.name}</span>
            </button>
          )
        })}
      </div>
    </section>
  )
}

function AddPlayersSheet({
  open,
  onOpenChange,
  overview,
  draft,
  onAdd,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  overview: SeasonSquadsOverview
  draft: SeasonSquadDraft
  onAdd: (playerId: number) => void
}) {
  const t = useTranslations('board.seasonSquads.editor')
  const [query, setQuery] = useState('')
  const squadName = (competitionId: number) =>
    overview.squads.find((squad) => squad.competitionId === competitionId)?.competitionName ?? ''
  const matches = overview.players.filter(
    (player) =>
      !draft.playerIds.includes(player.id) &&
      player.name.toLowerCase().includes(query.trim().toLowerCase()),
  )

  return (
    <BottomSheet
      open={open}
      onOpenChange={onOpenChange}
      title={t('addTitle')}
      description={t('addDescription')}
      closeLabel={t('close')}
    >
      <div className="flex flex-col gap-3">
        <label className="flex min-h-11 items-center gap-2 rounded-xl border border-border-strong bg-surface-sunken px-3 focus-within:ring-2 focus-within:ring-focus-ring">
          <Search aria-hidden="true" className="size-4 text-text-muted" />
          <span className="sr-only">{t('search')}</span>
          <input
            type="search"
            value={query}
            placeholder={t('search')}
            onChange={(event) => {
              setQuery(event.target.value)
            }}
            className="min-w-0 flex-1 bg-transparent py-2 outline-none placeholder:text-text-muted"
          />
        </label>
        {matches.length === 0 ? (
          <p className="py-4 text-center text-sm text-text-muted">{t('noMatches')}</p>
        ) : (
          <ul className="flex flex-col divide-y divide-border-default">
            {matches.map((player) => {
              const other = findOtherSquad(overview.squads, player.id, draft.competitionId)
              return (
                <li key={player.id}>
                  <motion.button
                    type="button"
                    disabled={other !== null}
                    whileTap={other === null ? { scale: 0.98 } : undefined}
                    onClick={() => {
                      onAdd(player.id)
                    }}
                    className="flex min-h-12 w-full items-center gap-3 py-2 text-left disabled:cursor-not-allowed"
                  >
                    <span
                      aria-hidden="true"
                      className={cn(
                        'flex size-8 shrink-0 items-center justify-center rounded-full border-2',
                        other === null ? 'border-border-strong' : 'border-transparent',
                      )}
                    >
                      {other === null && <Plus className="size-4 text-text-muted" />}
                    </span>
                    <span className="flex min-w-0 flex-1 flex-col">
                      <span className={cn('font-semibold', other !== null && 'text-text-muted')}>
                        {player.name}
                      </span>
                      {other !== null && (
                        <span className="text-xs text-text-muted">
                          {t('inOtherSquad', { squad: squadName(other) })}
                        </span>
                      )}
                    </span>
                  </motion.button>
                </li>
              )
            })}
          </ul>
        )}
      </div>
    </BottomSheet>
  )
}

/** The save button's text for what saving does. */
const SAVE_LABELS = {
  create: 'editor.create',
  save: 'editor.save',
  remove: 'editor.removeSquad',
} as const satisfies Record<SaveAction, string>

/** A save that went through: the squad was stored, or removed for having no players. */
const isDone = (outcome: SeasonSquadOutcome) => outcome === 'saved' || outcome === 'removed'

/**
 * The Board edits one competition's season squad (ADR-0008): its team, its players, the captain and
 * the vice-captain, and whether the vice-captain stands in. A player in another squad of the
 * season cannot be added; the website refuses it too, with the reason shown here.
 */
export function SeasonSquadEditor({ overview, squad, isPreview, save }: SeasonSquadEditorProps) {
  const t = useTranslations('board.seasonSquads')
  const router = useRouter()
  const [saved, setSaved] = useState(() => toDraft(squad))
  const [draft, setDraft] = useState(saved)
  const [isCreated, setCreated] = useState(squad.isCreated)
  const [isSheetOpen, setSheetOpen] = useState(false)
  const [feedback, setFeedback] = useState<Feedback>(null)
  const [isPending, startTransition] = useTransition()
  const standInLabelId = useId()
  const standInHintId = useId()

  const problems = getDraftProblems(draft, { isNew: !isCreated })
  const action = getSaveAction(draft, isCreated)
  // A save that just went through is reported until the next change; then the problems show.
  const shownProblems = feedback && isDone(feedback.outcome) ? [] : problems
  const isChanged = !isSameDraft(draft, saved)
  const players = useMemo(
    () =>
      draft.playerIds
        .map((id) => overview.players.find((player) => player.id === id))
        .filter((player) => player !== undefined)
        .sort((a, b) => a.name.localeCompare(b.name)),
    [draft.playerIds, overview.players],
  )
  const viceCaptainName = players.find((player) => player.id === draft.viceCaptainId)?.name

  const change = (next: SeasonSquadDraft) => {
    setDraft(next)
    setFeedback(null)
  }

  const submit = () => {
    startTransition(async () => {
      // The preview has no backend: it answers as the website would.
      const preview: SaveSeasonSquadResult = { status: action === 'remove' ? 'removed' : 'saved' }
      const result = save ? await save(draft) : preview
      setFeedback({ outcome: result.status, reason: result.reason })
      if (result.status !== 'saved' && result.status !== 'removed') return
      setSaved(draft)
      setCreated(result.status === 'saved')
      if (save) router.refresh()
    })
  }

  return (
    <div className="flex flex-col gap-5 pb-[calc(8rem+env(safe-area-inset-bottom))]">
      <ScreenHeader
        eyebrow={t('eyebrow', { season: overview.season })}
        title={squad.competitionName}
        back={{ href: '/board/season-squads', label: t('title') }}
        previewNote={isPreview ? t('preview') : undefined}
      />

      <TeamPicker
        teams={overview.teams}
        teamId={draft.teamId}
        onChange={(teamId) => {
          change({ ...draft, teamId })
        }}
      />

      <section className={SECTION_CLASS} aria-labelledby="season-squad-players">
        <div className="flex items-center justify-between gap-3">
          <h2 id="season-squad-players" className={SECTION_TITLE_CLASS}>
            {t('editor.players', { count: players.length })}
          </h2>
          <Button
            variant="outline"
            onClick={() => {
              setSheetOpen(true)
            }}
          >
            <Plus aria-hidden="true" className="size-4" />
            {t('editor.add')}
          </Button>
        </div>
        <p className="text-sm text-text-muted">{t('editor.leadersHint')}</p>
        {players.length === 0 ? (
          <p className="py-2 text-text-muted">{t('editor.noPlayers')}</p>
        ) : (
          <ul className="flex flex-col divide-y divide-border-default">
            <AnimatePresence initial={false}>
              {players.map((player) => (
                <motion.li
                  key={player.id}
                  layout="position"
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: 'auto', transition: POP }}
                  exit={ROW_EXIT}
                  className="flex min-h-14 items-center gap-2 overflow-hidden py-1"
                >
                  <span className="min-w-0 flex-1 truncate font-semibold">{player.name}</span>
                  <RoleToggle
                    label="C"
                    name={t('editor.makeCaptain', { name: player.name })}
                    isOn={draft.captainId === player.id}
                    onToggle={() => {
                      change(
                        setLeader(
                          draft,
                          'captain',
                          draft.captainId === player.id ? null : player.id,
                        ),
                      )
                    }}
                  />
                  <RoleToggle
                    label="VC"
                    name={t('editor.makeViceCaptain', { name: player.name })}
                    isOn={draft.viceCaptainId === player.id}
                    onToggle={() => {
                      change(
                        setLeader(
                          draft,
                          'viceCaptain',
                          draft.viceCaptainId === player.id ? null : player.id,
                        ),
                      )
                    }}
                  />
                  <motion.button
                    type="button"
                    whileTap={{ scale: 0.9 }}
                    aria-label={t('editor.remove', { name: player.name })}
                    onClick={() => {
                      change(removePlayer(draft, player.id))
                    }}
                    className="flex size-11 shrink-0 items-center justify-center rounded-full text-text-muted transition-colors duration-150 hover:bg-surface-raised hover:text-text-default"
                  >
                    <X aria-hidden="true" className="size-5" />
                  </motion.button>
                </motion.li>
              ))}
            </AnimatePresence>
          </ul>
        )}
      </section>

      <section className={cn(SECTION_CLASS, 'flex-row items-center justify-between gap-4')}>
        <div className="flex flex-col gap-1">
          <h2 id={standInLabelId} className="font-semibold">
            {t('editor.standIn')}
          </h2>
          <p id={standInHintId} className="text-sm text-text-muted">
            {viceCaptainName
              ? t('editor.standInHint', { name: viceCaptainName })
              : t('editor.standInNoVice')}
          </p>
        </div>
        <Switch
          isOn={draft.isViceCaptainStandingIn}
          isDisabled={draft.viceCaptainId === null}
          labelledBy={standInLabelId}
          describedBy={standInHintId}
          onChange={(isOn) => {
            change({ ...draft, isViceCaptainStandingIn: isOn })
          }}
        />
      </section>

      <div className="fixed inset-x-0 bottom-0 z-30 mx-auto flex w-full max-w-md flex-col gap-2 border-t border-border-default bg-surface-page/95 px-5 pt-3 pb-[max(1rem,env(safe-area-inset-bottom))] backdrop-blur">
        <AnimatePresence initial={false}>
          {(shownProblems.length > 0 || feedback) && (
            <motion.div
              key="feedback"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 8 }}
              transition={{ duration: 0.15 }}
            >
              {shownProblems.length > 0 ? (
                <ul role="alert" className="flex flex-col gap-1 text-sm text-status-missed-text">
                  {shownProblems.map((problem) => (
                    <li key={problem}>{t(`problem.${problem}`)}</li>
                  ))}
                </ul>
              ) : (
                feedback && (
                  <p
                    role={isDone(feedback.outcome) ? 'status' : 'alert'}
                    className={cn(
                      'flex items-center gap-2 text-sm font-medium',
                      isDone(feedback.outcome)
                        ? 'text-status-going-text'
                        : 'text-status-missed-text',
                    )}
                  >
                    {isDone(feedback.outcome) && <Check aria-hidden="true" className="size-4" />}
                    {feedback.outcome === 'refused' && feedback.reason
                      ? t('outcome.refused', { reason: feedback.reason })
                      : t(`outcome.${feedback.outcome}`)}
                  </p>
                )
              )}
            </motion.div>
          )}
        </AnimatePresence>
        {action === 'remove' && isChanged && (
          <p className="text-sm text-text-muted">{t('editor.removeHint')}</p>
        )}
        <Button
          size="lg"
          variant={action === 'remove' ? 'danger' : 'primary'}
          className="w-full"
          disabled={isPending || problems.length > 0 || (!isChanged && isCreated)}
          onClick={submit}
        >
          {isPending ? t('editor.saving') : t(SAVE_LABELS[action])}
        </Button>
      </div>

      <AddPlayersSheet
        open={isSheetOpen}
        onOpenChange={setSheetOpen}
        overview={overview}
        draft={draft}
        onAdd={(playerId) => {
          change(addPlayer(draft, playerId))
        }}
      />
    </div>
  )
}
