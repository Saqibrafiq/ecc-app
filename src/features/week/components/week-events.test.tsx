import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { forwardRef, type ReactNode } from 'react'
import { describe, expect, it, vi } from 'vitest'

import { toLocalDate as day, toLocalTime as time } from '@/domain/club-rules'
import { renderWithIntl } from '@/shared/testing/render-with-intl'

import type { AnswerOutcome, WeekEvent } from '../types'
import { WeekEvents } from './week-events'

vi.mock('@/i18n/navigation', () => ({
  Link: forwardRef<HTMLAnchorElement, { href: string; children: ReactNode }>(function Link(
    { href, children, ...props },
    ref,
  ) {
    return (
      <a ref={ref} href={href} {...props}>
        {children}
      </a>
    )
  }),
}))

const ECC_I = { id: 'ecc-1', name: 'ECC I' }
const ECC_II = { id: 'ecc-2', name: 'ECC II' }

const PRACTICE: WeekEvent = {
  id: 'practice',
  kind: 'practice',
  team: ECC_I,
  date: day('2027-05-05'),
  startTime: time('18:30'),
  ground: 'Erlangen ground',
  closesAt: '2027-05-05T04:30:00.000Z',
  isOpen: true,
  isOwnSquad: true,
  answer: null,
  reason: null,
  announcement: null,
}
const MATCH: WeekEvent = {
  ...PRACTICE,
  id: 'match',
  kind: 'match',
  date: day('2027-05-08'),
  startTime: time('11:00'),
  ground: 'Nürnberg',
  opponent: 'Nürnberg CC',
  competition: 'BCV Regionalliga',
  overs: 20,
  isHome: false,
  closesAt: '2027-05-04T21:59:59.999Z',
}
const OTHER_PRACTICE: WeekEvent = {
  ...PRACTICE,
  id: 'practice-ii',
  team: ECC_II,
  date: day('2027-05-06'),
  isOwnSquad: false,
}
const OTHER_MATCH: WeekEvent = {
  ...MATCH,
  id: 'match-ii',
  team: ECC_II,
  date: day('2027-05-09'),
  opponent: 'TSVGC',
  isOwnSquad: false,
}

const saving = (status: AnswerOutcome = 'saved') => vi.fn(() => Promise.resolve({ status }))
const card = (name: RegExp) => screen.getByRole('article', { name })

function renderWeek(
  ownEvents: WeekEvent[],
  otherEvents: WeekEvent[] = [],
  saveAnswer?: ReturnType<typeof saving>,
) {
  return renderWithIntl(
    <WeekEvents ownEvents={ownEvents} otherEvents={otherEvents} saveAnswer={saveAnswer} />,
  )
}

describe('WeekEvents', () => {
  it('shows what is still to answer, with each deadline in 24-hour time', () => {
    renderWeek([PRACTICE, MATCH])

    expect(screen.getByText('answers needed')).toBeInTheDocument()
    expect(screen.getByText("Wednesday's practice · Saturday's match")).toBeInTheDocument()
    expect(within(card(/vs Nürnberg CC/i)).getByText('Answer by Tue 23:59')).toBeInTheDocument()
    expect(within(card(/ECC I practice/i)).getByText("Before Saturday's match")).toBeInTheDocument()
  })

  it('records Going at once and counts down', async () => {
    const save = saving()
    renderWeek([PRACTICE, MATCH], [], save)

    const going = within(card(/ECC I practice/i)).getByRole('button', { name: 'Going' })
    await userEvent.click(going)

    expect(going).toHaveAttribute('aria-pressed', 'true')
    expect(save).toHaveBeenCalledWith({ eventId: 'practice', answer: 'going', reason: null })
    expect(screen.getByText('answer needed')).toBeInTheDocument()
  })

  it('takes an answer back when it is tapped again, so a mistaken tap is never final', async () => {
    const save = saving()
    renderWeek([{ ...MATCH, answer: 'going' }], [], save)

    expect(screen.getByText(/Tap your answer again to clear it/)).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Going' }))

    expect(save).toHaveBeenCalledWith({ eventId: 'match', answer: null, reason: null })
    expect(screen.getByRole('button', { name: 'Going' })).toHaveAttribute('aria-pressed', 'false')
    expect(screen.getByRole('button', { name: 'Not going' })).toHaveAttribute(
      'aria-pressed',
      'false',
    )
    expect(screen.getByText('answer needed')).toBeInTheDocument()
  })

  it('asks for a reason before recording Not going', async () => {
    const save = saving()
    renderWeek([MATCH], [], save)

    await userEvent.click(screen.getByRole('button', { name: 'Not going' }))
    const sheet = screen.getByRole('dialog', { name: 'Not going?' })
    await userEvent.click(within(sheet).getByRole('button', { name: 'Save' }))

    expect(within(sheet).getByRole('alert')).toHaveTextContent('Please give a reason.')
    expect(save).not.toHaveBeenCalled()

    await userEvent.type(within(sheet).getByLabelText('Reason'), '  Working late  ')
    await userEvent.click(within(sheet).getByRole('button', { name: 'Save' }))

    expect(save).toHaveBeenCalledWith({
      eventId: 'match',
      answer: 'not-going',
      reason: 'Working late',
    })
    expect(screen.getByRole('button', { name: 'Not going' })).toHaveAttribute(
      'aria-pressed',
      'true',
    )
    expect(screen.getByText('“Working late”')).toBeInTheDocument()
    expect(screen.getByText('All answered')).toBeInTheDocument()
  })

  it('keeps the earlier answer when the reason sheet is cancelled', async () => {
    renderWeek([MATCH])

    await userEvent.click(screen.getByRole('button', { name: 'Not going' }))
    await userEvent.click(screen.getByRole('button', { name: 'Cancel' }))

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Not going' })).toHaveAttribute(
      'aria-pressed',
      'false',
    )
  })

  it('shows answers as closed after the deadline, with nothing to undo', () => {
    renderWeek([{ ...MATCH, isOpen: false, answer: 'going' }])

    expect(screen.getByText('Answers closed')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Going' })).toBeDisabled()
    expect(screen.queryByText(/Tap your answer again/)).not.toBeInTheDocument()
    expect(screen.getByText('All answered')).toBeInTheDocument()
  })

  it('puts the earlier answer back and says why when saving fails', async () => {
    const save = vi
      .fn<() => Promise<{ status: AnswerOutcome }>>()
      .mockResolvedValueOnce({ status: 'closed' })
      .mockResolvedValueOnce({ status: 'error' })
    renderWeek([{ ...PRACTICE, answer: 'not-going', reason: 'Away' }, MATCH], [], save)

    const practice = card(/ECC I practice/i)
    await userEvent.click(within(practice).getByRole('button', { name: 'Going' }))

    expect(await within(practice).findByText('Answers for this have closed.')).toBeInTheDocument()
    expect(within(practice).getByRole('button', { name: 'Not going' })).toHaveAttribute(
      'aria-pressed',
      'true',
    )

    const match = card(/vs Nürnberg CC/i)
    await userEvent.click(within(match).getByRole('button', { name: 'Going' }))

    expect(
      await within(match).findByText('Your answer could not be saved. Please try again.'),
    ).toBeInTheDocument()
    expect(within(match).getByRole('button', { name: 'Going' })).toHaveAttribute(
      'aria-pressed',
      'false',
    )
  })

  it("lists the other team's events below, answered the same way", async () => {
    const save = saving()
    renderWeek([MATCH], [OTHER_PRACTICE, OTHER_MATCH], save)

    expect(screen.getByRole('heading', { name: 'ECC II this week' })).toBeInTheDocument()
    expect(within(card(/ECC II practice/i)).getByText('Practice · ECC II')).toBeInTheDocument()
    expect(
      within(card(/vs TSVGC/i)).getByText("Only if ECC II's captain needs a player"),
    ).toBeInTheDocument()

    await userEvent.click(within(card(/ECC II practice/i)).getByRole('button', { name: 'Going' }))
    expect(save).toHaveBeenCalledWith({ eventId: 'practice-ii', answer: 'going', reason: null })
    // Only the own team's events count as answers still needed.
    expect(screen.getByText('answer needed')).toBeInTheDocument()
  })

  it('leads to the team sheet once the squad is announced, instead of asking', () => {
    const announced = { ...MATCH, id: 'fixture-60', announcement: { role: 'twelfth' as const } }
    const { rerender } = renderWeek([PRACTICE, announced])

    const match = card(/vs Nürnberg CC/i)
    expect(within(match).getByRole('link', { name: /Squad announced.*12th man/ })).toHaveAttribute(
      'href',
      '/squad/60',
    )
    expect(within(match).queryByRole('button', { name: 'Going' })).not.toBeInTheDocument()
    expect(screen.getByText('answer needed')).toBeInTheDocument()

    rerender(
      <WeekEvents ownEvents={[{ ...announced, announcement: { role: null } }]} otherEvents={[]} />,
    )
    expect(screen.getByRole('link', { name: /See the team sheet/ })).toBeInTheDocument()
  })

  it('shows no banner for a member whose team has nothing this week', () => {
    renderWeek([], [OTHER_PRACTICE])

    expect(screen.queryByText(/answers? needed|All answered/)).not.toBeInTheDocument()
    expect(screen.getByRole('article', { name: /ECC II practice/i })).toBeInTheDocument()
  })
})
