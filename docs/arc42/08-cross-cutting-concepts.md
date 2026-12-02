# 8. Cross-cutting Concepts

## 8.1 Time

- All club rules are defined in **Europe/Berlin** local time and stored as UTC instants. One module (`domain/club-rules/local-time.ts`) converts, using only the platform's `Intl` API; nothing else touches time zones. Local days are `LocalDate` (`YYYY-MM-DD`) and times `LocalTime` (`HH:mm`), branded types validated once at the boundary.
- Domain functions take `now` as an argument; tests pin it, including the DST weeks.

## 8.2 Security and roles

- First sign-in and recovery: one-time invite links created by the admin (random token, only its hash stored, 7-day expiry, single use), shared on WhatsApp (ADR-0006).
- Session: the member signs in with their club account; the app's server calls the website's login and keeps the Payload token in an HTTP-only, `Secure` (in production), same-site cookie (`ecc-session`) on the app's domain, expiring with the token; the browser never sees it. Every backend call runs as the member (`Authorization: JWT`), so the website's access rules apply; only system tasks (creating the week's practices) run as the service account (API key).
- Server Actions have no route, so the locale comes from next-intl's cookie there (`i18n/request.ts`).
- Roles: `player`, `captain` (of one team), `admin`. Checked in every server action and again by Payload access control.
- Job endpoint: HMAC-SHA256 signature over a timestamp, compared in constant time; requests more than five minutes off the server's real clock are rejected (replay protection), whatever the development clock (`APP_NOW`) says.

## 8.3 Privacy

- Data minimisation: only what the club rules need.
- Who is going or not going for each match and practice is visible to all members: the app is the squad availability sheet of motion 2026/06. The **reasons** for not going are visible only to the player, their captain and admins.
- Spielerpasses and match report sheets: private storage, served through an access-checked route. Spielerpasses are visible to admins and to the captain of an approved squad the player is in; the filled sheet and the uploaded signed sheet to admins and the captain of the match's squad. Never cached by the service worker, never in notifications or logs.
- Notifications contain no personal data beyond what the recipient may see.
- Push devices are stored with a short label ("iPhone · Safari"), not the full user agent. Members never read or write `push-subscriptions` directly: the app server does, with its service account, after checking the session. Signing out ends the device's subscription first, so the next member on a shared phone gets none of the previous one's notifications.

## 8.4 Offline and installability

- Web app manifest (name, icons, theme colours, `display: standalone`). The service worker (`public/sw.js`, served uncached) handles push only and caches nothing yet; reading the last-seen week offline is open (TD-8).
- Writes require a connection; the UI says so and keeps the user's choice until it can be sent.

## 8.5 Design system, motion, i18n, accessibility

- **Direction "Refined club"**, chosen on 2026-11-26 (it succeeds "Scoreboard" of 2026-11-08). Deep night navy with a soft glow from the top; cards lift off the page (`surface-card`: faint top light, soft shadow); the club kit's gold for matches and a sky blue for practices, so the two are never confused; status colours with meaning only (green Going, rose Not going). Barlow Condensed for dates, numbers and headings in sentence case, Inter for text; small spaced capitals only for eyebrows. lucide icons beside every heading, chip and meta line. Tokens in `src/app/globals.css`; no pure white anywhere. The club crest leads the sign-in screen.
- **A player's week, top to bottom:** the greeting (no avatar); the week strip (today in gold; a trophy for the own squad's match and a dumbbell for every practice, those for other squads drawn lighter, since practices are open to all); a banner with the answers still needed; one card per event (kind chip, answer deadline, big date, time and ground, Going / Not going), the other team's below with their team named; the selection standing over the last 4 practice weeks. Tapping the current answer again takes it back ("no answer"), so a mistaken tap is never final; once a squad is announced, the card leads to the team sheet instead.
- **Building blocks:** shadcn/ui-style primitives with `cva` variants; in `shared/ui`: `Button` (primary in match gold, outline), `BottomSheet` (Radix dialog sliding up to thumb height), `BottomNav` (a floating frosted bar, the current page's pill gliding between items), `Stagger` (a screen's sections rising in one after another), `RoleIcon` (a player's role from the website, drawn in the icons' style: bat for a batter, ball for a bowler, bat and ball for an all-rounder, the wicket for a keeper; in selection, the team sheet and the Board's review), `SegmentedNav` (views of one thing as links, e.g. This week / Season) and `Switch` (an on/off setting with a gliding thumb). Times are shown in 24-hour format in both languages. Motion for every interactive element (press feedback, the answer pill gliding to the choice, screens fading and rising in), turned into fades only under reduced motion by `MotionProvider`. A disabled control goes flat and dashed rather than faded, so its text keeps its contrast.
- **i18n:** next-intl in English (default, no prefix) and German (`/de`); the locale comes from the root `[locale]` segment via `next/root-params`. Members switch the language on their profile; next-intl keeps the choice in its cookie, so the app opens in that language on the next visit.
- **Accessibility:** WCAG 2.2 AA; axe runs in the Playwright tests on iPhone and Android profiles, once each screen has settled (`e2e/axe.ts` waits for fades to finish); touch targets at least 44 px (answer buttons 48 px).
- **Installability:** `app/manifest.ts` (standalone, portrait, navy theme), icons in `public/icons` including a maskable one and an Apple touch icon.

## 8.6 Error handling

Typed results from server actions (`ok`, `invalid`, `unauthorized`, `closed`, `error`); every screen covers loading, empty, error, success and offline states; failures are logged on the server, never swallowed.
