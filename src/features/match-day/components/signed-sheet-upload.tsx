'use client'

import {
  Camera,
  CircleCheck,
  Expand,
  ImageOff,
  LoaderCircle,
  RefreshCw,
  Trash2,
} from 'lucide-react'
import { AnimatePresence, motion } from 'motion/react'
import Image from 'next/image'
import { useFormatter, useTranslations } from 'next-intl'
import { type ChangeEvent, useEffect, useId, useState, useTransition } from 'react'

import { cn } from '@/shared/lib/cn'
import { BottomSheet } from '@/shared/ui/bottom-sheet'
import { Button } from '@/shared/ui/button'
import { buttonVariants } from '@/shared/ui/button-variants'

import type {
  DeleteSheetOutcome,
  DeleteSignedSheet,
  SignedSheetOutcome,
  UploadSignedSheet,
} from '../types'
import { scalePhoto } from './scale-photo'

export type SignedSheetUploadProps = {
  fixtureId: number
  uploadedAt: string | null
  /** Uploads on the server; without it (the preview) the photo stays in the page. */
  uploadSignedSheet?: UploadSignedSheet
  /** Deletes on the server; without it (the preview) the photo is removed from the page. */
  deleteSignedSheet?: DeleteSignedSheet
}

/** A4 portrait: the shape the full view reserves while the photo loads. */
const SHEET = { width: 1131, height: 1600 } as const
const FADE = { duration: 0.18 } as const

/**
 * The captain photographs the signed sheet after the match and uploads it (UC-22). Before: a
 * dashed area to take the photo, with the league deadline. After: a thumbnail with when it was
 * uploaded, a full view, and ways to replace or delete it (a wrong photo need not stay). The chosen
 * photo shows at once while it uploads.
 */
export function SignedSheetUpload({
  fixtureId,
  uploadedAt,
  uploadSignedSheet,
  deleteSignedSheet,
}: SignedSheetUploadProps) {
  const t = useTranslations('matchDay.signed')
  const format = useFormatter()
  const id = useId()
  const [lastUpload, setLastUpload] = useState(uploadedAt)
  const [outcome, setOutcome] = useState<SignedSheetOutcome | null>(null)
  const [localUrl, setLocalUrl] = useState<string | null>(null)
  // Which photo has actually loaded, or failed: only a photo that loaded can be opened.
  const [loadedSrc, setLoadedSrc] = useState<string | null>(null)
  const [brokenSrc, setBrokenSrc] = useState<string | null>(null)
  const [isViewing, setIsViewing] = useState(false)
  const [isUploading, startUploading] = useTransition()
  const [isConfirming, setIsConfirming] = useState(false)
  const [deleteOutcome, setDeleteOutcome] = useState<DeleteSheetOutcome | null>(null)
  const [isDeleting, startDeleting] = useTransition()

  // The chosen photo is shown from memory; release it when it is replaced or the screen closes.
  useEffect(
    () => () => {
      if (localUrl) URL.revokeObjectURL(localUrl)
    },
    [localUrl],
  )

  const serverUrl =
    lastUpload && uploadSignedSheet
      ? // Private: served by the app server after its access check; the time busts the cache.
        `/api/match-day/${String(fixtureId)}/signed-sheet?v=${encodeURIComponent(lastUpload)}`
      : null
  const src = localUrl ?? serverUrl
  const isBroken = src !== null && brokenSrc === src
  const canView = src !== null && loadedSrc === src && !isUploading
  const hasPhoto = Boolean(lastUpload) || localUrl !== null

  const upload = (event: ChangeEvent<HTMLInputElement>) => {
    const [file] = event.target.files ?? []
    event.target.value = ''
    if (!file) return
    setOutcome(null)
    setDeleteOutcome(null)
    startUploading(async () => {
      const photo = await scalePhoto(file)
      setLocalUrl(URL.createObjectURL(photo))
      const form = new FormData()
      form.set('fixtureId', String(fixtureId))
      form.set('sheet', photo)
      const status = uploadSignedSheet ? (await uploadSignedSheet(form)).status : 'uploaded'
      setOutcome(status)
      if (status === 'uploaded') setLastUpload(new Date().toISOString())
      else setLocalUrl(null)
    })
  }

  const remove = () => {
    startDeleting(async () => {
      const status = deleteSignedSheet ? (await deleteSignedSheet({ fixtureId })).status : 'deleted'
      setDeleteOutcome(status)
      setIsConfirming(false)
      if (status !== 'deleted') return
      setOutcome(null)
      setLastUpload(null)
      setLocalUrl(null)
    })
  }

  const uploadedAtText =
    lastUpload &&
    format.dateTime(new Date(lastUpload), {
      weekday: 'short',
      day: 'numeric',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit',
      hourCycle: 'h23',
    })

  return (
    <div className="flex flex-col gap-4 surface-card p-4">
      <p className="text-sm text-text-muted">{t('text')}</p>

      <input
        id={id}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        capture="environment"
        disabled={isUploading}
        onChange={upload}
        aria-label={hasPhoto ? t('replace') : t('upload')}
        aria-describedby={hasPhoto ? undefined : `${id}-deadline`}
        className="peer sr-only"
      />

      {hasPhoto ? (
        <div className="flex items-center gap-3 rounded-xl bg-surface-sunken p-3">
          <button
            type="button"
            onClick={() => {
              setIsViewing(true)
            }}
            disabled={!canView}
            aria-label={t('view')}
            className="relative flex size-20 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-surface-raised ring-1 ring-border-default disabled:cursor-default"
          >
            {src && !isBroken ? (
              <>
                {loadedSrc !== src && (
                  <span
                    aria-hidden="true"
                    className="absolute inset-0 bg-surface-raised motion-safe:animate-pulse"
                  />
                )}
                <Image
                  src={src}
                  alt=""
                  fill
                  sizes="80px"
                  unoptimized
                  onLoad={() => {
                    setLoadedSrc(src)
                  }}
                  onError={() => {
                    setBrokenSrc(src)
                  }}
                  className={cn(
                    'object-cover transition-opacity duration-200',
                    loadedSrc === src ? 'opacity-100' : 'opacity-0',
                  )}
                />
              </>
            ) : (
              <ImageOff aria-hidden="true" className="size-6 text-text-muted" />
            )}
            <AnimatePresence>
              {isUploading && (
                <motion.span
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  transition={FADE}
                  className="absolute inset-0 flex items-center justify-center bg-surface-page/70"
                >
                  <LoaderCircle aria-hidden="true" className="size-6 motion-safe:animate-spin" />
                </motion.span>
              )}
            </AnimatePresence>
          </button>
          <div className="flex min-w-0 flex-1 flex-col gap-1">
            {isUploading ? (
              <span className="text-sm font-semibold">{t('uploading')}</span>
            ) : (
              <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-status-going-text">
                <CircleCheck aria-hidden="true" className="size-4" />
                {t('done')}
              </span>
            )}
            {uploadedAtText && <span className="text-xs text-text-muted">{uploadedAtText}</span>}
            {isBroken && <span className="text-xs text-text-muted">{t('broken')}</span>}
            {!isUploading && (
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
                {canView && (
                  <button
                    type="button"
                    onClick={() => {
                      setIsViewing(true)
                    }}
                    className="inline-flex min-h-8 items-center gap-1.5 rounded-md text-sm font-semibold text-accent-match hover:underline"
                  >
                    <Expand aria-hidden="true" className="size-4" />
                    {t('view')}
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    setIsConfirming(true)
                  }}
                  className="inline-flex min-h-8 items-center gap-1.5 rounded-md text-sm font-semibold text-status-missed-text hover:underline"
                >
                  <Trash2 aria-hidden="true" className="size-4" />
                  {t('delete')}
                </button>
              </div>
            )}
          </div>
        </div>
      ) : (
        <label
          htmlFor={id}
          className="flex cursor-pointer flex-col items-center gap-2 rounded-xl border-2 border-dashed border-border-strong bg-surface-sunken/50 px-4 py-7 text-center transition-colors duration-150 peer-focus-visible:border-accent-match peer-disabled:cursor-not-allowed hover:border-accent-match/70 hover:bg-surface-sunken"
        >
          <span className="flex size-12 items-center justify-center rounded-full bg-accent-match/15">
            {isUploading ? (
              <LoaderCircle
                aria-hidden="true"
                className="size-6 text-accent-match motion-safe:animate-spin"
              />
            ) : (
              <Camera aria-hidden="true" className="size-6 text-accent-match" />
            )}
          </span>
          <span className="font-semibold">{isUploading ? t('uploading') : t('upload')}</span>
          <span id={`${id}-deadline`} className="text-sm text-text-muted">
            {t('deadline')}
          </span>
        </label>
      )}

      <AnimatePresence initial={false}>
        {outcome === 'uploaded' && (
          <motion.p
            key="uploaded"
            role="status"
            initial={{ opacity: 0, y: -4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            transition={FADE}
            className="text-sm font-medium text-status-going-text"
          >
            {t('uploaded')}
          </motion.p>
        )}
        {deleteOutcome === 'deleted' && (
          <motion.p
            key="deleted"
            role="status"
            initial={{ opacity: 0, y: -4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            transition={FADE}
            className="text-sm font-medium text-text-muted"
          >
            {t('deleted')}
          </motion.p>
        )}
        {deleteOutcome !== null && deleteOutcome !== 'deleted' && (
          <motion.p
            key="delete-error"
            role="alert"
            initial={{ opacity: 0, y: -4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            transition={FADE}
            className="rounded-xl bg-status-missed-surface px-3 py-2 text-sm font-medium text-status-missed-text"
          >
            {t(`deleteErrors.${deleteOutcome}`)}
          </motion.p>
        )}
        {outcome !== null && outcome !== 'uploaded' && (
          <motion.p
            key="error"
            role="alert"
            initial={{ opacity: 0, y: -4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            transition={FADE}
            className="rounded-xl bg-status-missed-surface px-3 py-2 text-sm font-medium text-status-missed-text"
          >
            {t(`errors.${outcome}`)}
          </motion.p>
        )}
      </AnimatePresence>

      {hasPhoto && (
        <label
          htmlFor={id}
          className={cn(
            buttonVariants({ variant: 'outline' }),
            'w-full cursor-pointer peer-focus-visible:ring-2 peer-focus-visible:ring-accent-match peer-disabled:cursor-not-allowed',
          )}
        >
          <RefreshCw aria-hidden="true" className="size-5" />
          {t('replace')}
        </label>
      )}

      <BottomSheet
        open={isConfirming}
        onOpenChange={setIsConfirming}
        title={t('deleteConfirm.title')}
        description={t('deleteConfirm.text')}
        closeLabel={t('close')}
      >
        <div className="flex flex-col gap-2 pt-1">
          <Button variant="danger" size="lg" disabled={isDeleting} onClick={remove}>
            {isDeleting ? (
              <LoaderCircle aria-hidden="true" className="size-5 motion-safe:animate-spin" />
            ) : (
              <Trash2 aria-hidden="true" className="size-5" />
            )}
            {t('deleteConfirm.confirm')}
          </Button>
          <Button
            variant="outline"
            size="lg"
            onClick={() => {
              setIsConfirming(false)
            }}
          >
            {t('deleteConfirm.keep')}
          </Button>
        </div>
      </BottomSheet>

      <BottomSheet
        open={isViewing && canView}
        onOpenChange={setIsViewing}
        title={t('title')}
        description={uploadedAtText ? t('uploadedAt', { date: uploadedAtText }) : undefined}
        closeLabel={t('close')}
      >
        {src && canView && (
          <Image
            src={src}
            alt={t('alt')}
            width={SHEET.width}
            height={SHEET.height}
            unoptimized
            className="h-auto max-h-[70dvh] w-full rounded-xl bg-surface-raised object-contain"
          />
        )}
      </BottomSheet>
    </div>
  )
}
