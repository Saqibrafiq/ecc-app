'use client'

import { ArrowRight, Eye, EyeOff, Info, LoaderCircle, Lock, Mail } from 'lucide-react'
import { AnimatePresence, motion, useAnimationControls } from 'motion/react'
import { useTranslations } from 'next-intl'
import { useActionState, useEffect, useId, useState } from 'react'

import { cn } from '@/shared/lib/cn'
import { Button } from '@/shared/ui/button'

import { INITIAL_SIGN_IN_STATE, type SignInField, type SignInState } from '../domain/sign-in'

export type SignInFormProps = {
  signIn: (state: SignInState, formData: FormData) => Promise<SignInState>
}

const INPUT_CLASS =
  'min-h-13 w-full rounded-xl border border-border-default bg-surface-sunken pr-12 pl-11 text-base text-text-default transition-[border-color,box-shadow] duration-150 placeholder:text-text-muted focus:border-accent-match focus:shadow-[0_0_0_4px_oklch(0.82_0.15_78/0.15)] focus:outline-none aria-invalid:border-status-missed-solid'
const RISE = (delay: number) => ({ duration: 0.35, delay, ease: [0.22, 1, 0.36, 1] }) as const
const SHAKE = { x: [0, -10, 10, -6, 6, 0], transition: { duration: 0.4 } }

function inputType(isPassword: boolean, isShown: boolean) {
  if (!isPassword) return 'email'
  return isShown ? 'text' : 'password'
}

/** Email and password of the member's club account. */
export function SignInForm({ signIn }: SignInFormProps) {
  const t = useTranslations('signIn')
  const id = useId()
  const [state, formAction, isPending] = useActionState(signIn, INITIAL_SIGN_IN_STATE)
  const [isPasswordShown, setIsPasswordShown] = useState(false)
  const shake = useAnimationControls()
  const fieldErrors = state.status === 'invalid' ? state.fieldErrors : {}
  const email = state.status === 'idle' ? '' : state.email
  const errorId = (field: SignInField) => `${id}-${field}-error`

  let alert: string | null = null
  if (state.status === 'rejected') alert = t(`rejected.${state.reason}`)
  if (state.status === 'error') alert = t('error')

  // A refused sign-in shakes the form once, as a door that stays shut.
  useEffect(() => {
    if (state.status === 'rejected' || state.status === 'invalid') void shake.start(SHAKE)
  }, [state, shake])

  return (
    <motion.form
      action={formAction}
      noValidate
      animate={shake}
      className="flex flex-col gap-5 surface-card p-5"
    >
      <AnimatePresence initial={false}>
        {alert && (
          <motion.p
            role="alert"
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            className="overflow-hidden rounded-xl bg-status-missed-surface px-3 py-2.5 text-sm font-medium text-status-missed-text"
          >
            {alert}
          </motion.p>
        )}
      </AnimatePresence>
      {(['email', 'password'] as const).map((field, index) => {
        const Icon = field === 'email' ? Mail : Lock
        const isPassword = field === 'password'
        return (
          <motion.div
            key={field}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={RISE(0.35 + index * 0.07)}
            className="flex flex-col gap-1.5"
          >
            <label htmlFor={`${id}-${field}`} className="text-sm font-semibold">
              {t(field)}
            </label>
            <div className="relative">
              <Icon
                aria-hidden="true"
                className="pointer-events-none absolute top-1/2 left-3.5 size-5 -translate-y-1/2 text-text-muted"
              />
              <input
                id={`${id}-${field}`}
                name={field}
                type={inputType(isPassword, isPasswordShown)}
                autoComplete={isPassword ? 'current-password' : 'email'}
                defaultValue={isPassword ? undefined : email}
                required
                aria-invalid={fieldErrors[field] ? true : undefined}
                aria-describedby={fieldErrors[field] ? errorId(field) : undefined}
                className={cn(INPUT_CLASS, !isPassword && 'pr-4')}
              />
              {isPassword && (
                <button
                  type="button"
                  aria-pressed={isPasswordShown}
                  aria-label={t('showPassword')}
                  onClick={() => {
                    setIsPasswordShown((shown) => !shown)
                  }}
                  className="absolute top-1/2 right-1.5 flex size-10 -translate-y-1/2 items-center justify-center rounded-lg text-text-muted transition-colors hover:bg-surface-raised hover:text-text-default"
                >
                  {isPasswordShown ? (
                    <EyeOff aria-hidden="true" className="size-5" />
                  ) : (
                    <Eye aria-hidden="true" className="size-5" />
                  )}
                </button>
              )}
            </div>
            {fieldErrors[field] && (
              <p id={errorId(field)} className="text-sm font-medium text-status-missed-text">
                {t(`errors.${fieldErrors[field]}`)}
              </p>
            )}
          </motion.div>
        )
      })}
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={RISE(0.5)}
      >
        <Button
          type="submit"
          size="lg"
          disabled={isPending}
          aria-busy={isPending}
          className="group w-full"
        >
          {isPending && (
            <LoaderCircle aria-hidden="true" className="size-5 motion-safe:animate-spin" />
          )}
          {isPending ? t('signingIn') : t('submit')}
          {!isPending && (
            <ArrowRight
              aria-hidden="true"
              className="size-5 transition-transform duration-150 group-hover:translate-x-0.5"
            />
          )}
        </Button>
      </motion.div>
      <p className="flex gap-2 text-sm text-text-muted">
        <Info aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
        {t('help')}
      </p>
    </motion.form>
  )
}
