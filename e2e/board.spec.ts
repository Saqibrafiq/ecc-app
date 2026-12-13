import { expect, type Page, test } from '@playwright/test'

import { AxeBuilder } from './axe'

const TAGS = ['wcag2a', 'wcag2aa', 'wcag22aa']
const scan = (page: Page) => new AxeBuilder({ page }).withTags(TAGS).analyze()

test.describe("the Board's squads", () => {
  test('reaches the Board and sees the squad waiting for approval first', async ({ page }) => {
    await page.goto('/')
    await page
      .getByRole('navigation', { name: 'Main' })
      .getByRole('link', { name: 'Board' })
      .click()

    await expect(page.getByRole('heading', { level: 1, name: 'Squads' })).toBeVisible()
    await expect(page.getByRole('listitem').first()).toContainText('Waiting for your approval')
    await expect(page).toHaveTitle('Board')
  })

  test('extends the deadline and approves the squad', async ({ page }) => {
    await page.goto('/board/squad/201')

    await page.getByRole('button', { name: 'Thursday' }).click()
    await expect(page.getByRole('status')).toHaveText('Deadline changed.')

    await page.getByRole('button', { name: 'Approve and announce' }).click()
    await expect(page.getByRole('status')).toHaveText('Approved and announced.')
    await expect(page.getByRole('button', { name: 'Reopen for the captain' })).toBeVisible()
  })

  test('sends the squad back to the captain with a note', async ({ page }) => {
    await page.goto('/board/squad/201')

    await page.getByRole('button', { name: 'Send back to the captain' }).click()
    const sheet = page.getByRole('dialog', { name: 'Send back' })
    await sheet.getByLabel('Note to the captain').fill('Pick a wicket-keeper')
    await sheet.getByRole('button', { name: 'Send back' }).click()

    await expect(page.getByRole('status')).toHaveText('Sent back to the captain.')
    await expect(page.getByText('Your note: Pick a wicket-keeper')).toBeVisible()
  })

  test('speaks German under /de', async ({ page }) => {
    await page.goto('/de/board')

    await expect(page.getByRole('heading', { level: 1, name: 'Kader' })).toBeVisible()
  })

  test('has no accessibility violations on the Board screens', async ({ page }) => {
    for (const path of ['/board', '/board/squad/201', '/board/squad/9']) {
      await page.goto(path)
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
      expect((await scan(page)).violations, path).toEqual([])
    }

    await page.goto('/board/squad/201')
    await page.getByRole('button', { name: 'Send back to the captain' }).click()
    await expect(page.getByRole('dialog')).toBeVisible()
    // The page behind the open sheet is dimmed and hidden from assistive technology (modal).
    const sheetScan = await new AxeBuilder({ page })
      .include('[role="dialog"]')
      .withTags(TAGS)
      .analyze()
    expect(sheetScan.violations).toEqual([])
  })
})

test.describe("the Board's season squads", () => {
  test('creates a squad: team, a player who is in no squad yet, the captain', async ({ page }) => {
    await page.goto('/board')
    await page.getByRole('link', { name: 'Season squads' }).click()
    await expect(page.getByRole('heading', { level: 1, name: 'Season squads' })).toBeVisible()
    await expect(page).toHaveTitle('Season squads')

    await page.getByRole('link', { name: 'Create squad' }).click()
    await expect(
      page.getByRole('heading', { level: 1, name: 'BCV T20 1. Verbandsliga' }),
    ).toBeVisible()
    await page.getByRole('radio', { name: 'ECC II' }).click()

    await page.getByRole('button', { name: 'Add' }).click()
    const sheet = page.getByRole('dialog', { name: 'Add players' })
    // Only the other T20 squad's players are taken: a 50-over squad's may join (R-9).
    await expect(sheet.getByRole('button', { name: /Karthik Rao/ })).toBeDisabled()
    await expect(sheet.getByRole('button', { name: /Ali Shan/ })).toBeEnabled()
    await sheet.getByRole('button', { name: /Jimmy Joshi/ }).click()
    await page.keyboard.press('Escape')

    await page.getByRole('button', { name: 'Jimmy Joshi as captain' }).click()
    await page.getByRole('button', { name: 'Create squad' }).click()
    await expect(page.getByRole('status')).toHaveText('Squad saved.')
  })

  test('speaks German under /de', async ({ page }) => {
    await page.goto('/de/board/season-squads')

    await expect(page.getByRole('heading', { level: 1, name: 'Saisonkader' })).toBeVisible()
  })

  test('has no accessibility violations on the season squad screens', async ({ page }) => {
    for (const path of [
      '/board/season-squads',
      '/board/season-squads/3',
      '/board/season-squads/99',
    ]) {
      await page.goto(path)
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
      expect((await scan(page)).violations, path).toEqual([])
    }

    await page.goto('/board/season-squads/3')
    await page.getByRole('button', { name: 'Add' }).click()
    await expect(page.getByRole('dialog')).toBeVisible()
    const sheetScan = await new AxeBuilder({ page })
      .include('[role="dialog"]')
      .withTags(TAGS)
      .analyze()
    expect(sheetScan.violations).toEqual([])
  })
})
