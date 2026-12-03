// Captures the README screenshots from the preview (sample data) on a phone-sized viewport.
// Every person's name, email address and Spielerpass number is blurred before capture: the
// sample names are realistic, and the README is public.
//
// Usage: build and serve the preview (`BACKEND_URL= pnpm build`, then
// `BACKEND_URL= pnpm start --port 3107`), then `SCREENSHOT_URL=http://localhost:3107 pnpm screenshots`.

import { mkdir, readdir, readFile } from 'node:fs/promises'
import path from 'node:path'

import { chromium } from '@playwright/test'

const BASE_URL = process.env.SCREENSHOT_URL ?? 'http://localhost:3000'
const OUT_DIR = 'docs/screenshots'
const VIEWPORT = { width: 390, height: 844 }
const SETTLE_MS = 600

/** The screens shown in the README, in reading order. */
const SCREENS = [
  { file: 'week', path: '/en' },
  { file: 'team-selection', path: '/en/team/squad/201' },
  { file: 'board', path: '/en/board' },
  { file: 'season-squad-editor', path: '/en/board/season-squads/3' },
  { file: 'team-sheet', path: '/en/squad/201' },
  { file: 'match-day', path: '/en/team/match-day/201' },
  { file: 'attendance', path: '/en/attendance' },
  { file: 'season', path: '/en/season' },
  { file: 'my-squad', path: '/en/profile/squad' },
  { file: 'week-de', path: '/de' },
]

/** Every person the preview's sample data names: "First Last" strings in its server modules. */
async function getSampleNames() {
  const files = (await readdir('src/features', { recursive: true })).filter((file) =>
    /server[\\/](sample-[\w-]+|queries)\.ts$/.test(file),
  )
  const names = new Set()
  for (const file of files) {
    const source = await readFile(path.join('src/features', file), 'utf8')
    for (const [, name] of source.matchAll(/'([A-Z][a-z]+(?: [A-Z][a-z]+){1,2})'/g)) {
      names.add(name)
    }
  }
  return [...names]
}

/** Runs in the page: blurs names, emails and pass numbers, and removes the preview badges. */
function protectPersonalData(names) {
  const firstNames = [...new Set(names.map((name) => name.split(' ')[0]))]
  // Full names before first names, so "Ali Shan" is caught whole.
  const words = [...names, ...firstNames].map((word) => word.replace('.', '\\.'))
  const PRIVATE = new RegExp(
    `\\b(?:${words.join('|')})\\b|[\\w.+-]+@[\\w-]+\\.[\\w.]+|\\b[A-Z]{2}-\\d{2}-\\d{3}\\b`,
    'g',
  )

  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT)
  const nodes = []
  while (walker.nextNode()) nodes.push(walker.currentNode)

  for (const node of nodes) {
    const text = node.nodeValue ?? ''
    // search() ignores the global flag's lastIndex, which test() would move past a match.
    if (text.search(PRIVATE) === -1) continue
    // One inline wrapper per text node, so flex and grid layouts keep a single item.
    const wrapper = document.createElement('span')
    let at = 0
    for (const match of text.matchAll(PRIVATE)) {
      wrapper.append(text.slice(at, match.index))
      const hidden = document.createElement('span')
      hidden.textContent = match[0]
      hidden.style.filter = 'blur(5px)'
      wrapper.append(hidden)
      at = match.index + match[0].length
    }
    wrapper.append(text.slice(at))
    node.replaceWith(wrapper)
  }

  // The preview badge: the outermost element whose whole text is the badge's.
  for (const element of document.querySelectorAll('body *')) {
    const text = element.textContent?.trim() ?? ''
    const isBadge = /^(Preview|Vorschau)\b/.test(text) && text.length < 100
    if (isBadge && element.parentElement?.textContent?.trim() !== text) {
      element.style.display = 'none'
    }
  }
}

await mkdir(OUT_DIR, { recursive: true })
const names = await getSampleNames()
const browser = await chromium.launch()
const page = await browser.newPage({
  viewport: VIEWPORT,
  deviceScaleFactor: 2,
  colorScheme: 'dark',
  // Captures the screens at rest, not mid-animation.
  reducedMotion: 'reduce',
})

for (const screen of SCREENS) {
  await page.goto(`${BASE_URL}${screen.path}`, { waitUntil: 'networkidle' })
  await page.waitForTimeout(SETTLE_MS)
  await page.evaluate(protectPersonalData, names)
  await page.screenshot({ path: `${OUT_DIR}/${screen.file}.png` })
  process.stdout.write(`${OUT_DIR}/${screen.file}.png\n`)
}

await browser.close()
