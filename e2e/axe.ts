import BaseAxeBuilder from '@axe-core/playwright'
import type { Page } from '@playwright/test'

const SAMPLE_GAP_MS = 120
const MAX_SAMPLES = 50
const STABLE_SAMPLES = 3

/**
 * Running finite animations and fades not yet started, then every inline opacity and transform, as
 * one comparable snapshot.
 */
function snapshot(page: Page): Promise<string> {
  return page.evaluate(() => {
    const running = document.getAnimations().filter((animation) => {
      const iterations = animation.effect?.getComputedTiming().iterations
      return animation.playState === 'running' && iterations !== Infinity
    }).length
    // Where the browser cannot run an animation natively (WebKit), and for springs, Motion runs it
    // in script and writes it inline instead: a fade as opacity, a sheet sliding up as transform.
    const inline = [
      ...document.querySelectorAll<HTMLElement>('[style*="opacity"], [style*="transform"]'),
    ]
      .map((element) => `${element.style.opacity}/${element.style.transform}`)
      .join(',')
    // Before hydration, server-rendered sections wait at opacity 0 for their fade to start.
    const waiting = document.querySelectorAll('[style*="opacity:0"], [style*="opacity: 0;"]').length
    return `${String(running + waiting)}|${inline}`
  })
}

/**
 * Waits until every finite animation has finished: screens fade and rise in, and axe would
 * otherwise measure the contrast of half-faded text. Endless ones (a pulsing bell, the drifting
 * lights on the sign-in page) are left out, as they never change what is read.
 */
export async function settle(page: Page): Promise<void> {
  let previous = await snapshot(page)
  let unchanged = 0
  for (let sample = 0; sample < MAX_SAMPLES; sample += 1) {
    await page.waitForTimeout(SAMPLE_GAP_MS)
    const current = await snapshot(page)
    // Settled: nothing running, and no opacity moved for several looks in a row, longer than any
    // stagger delay (a dimmed backdrop behind an open sheet stays below 1 on purpose).
    unchanged = current === previous && current.startsWith('0|') ? unchanged + 1 : 0
    if (unchanged >= STABLE_SAMPLES) return
    previous = current
  }
}

/** AxeBuilder that analyses the screen only once it has settled. */
export class AxeBuilder extends BaseAxeBuilder {
  readonly #page: Page

  constructor(options: ConstructorParameters<typeof BaseAxeBuilder>[0]) {
    super(options)
    this.#page = options.page
  }

  override async analyze(): ReturnType<BaseAxeBuilder['analyze']> {
    await settle(this.#page)
    return super.analyze()
  }
}
