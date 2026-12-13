# 0008. Season squads per competition replace team squads

- Status: accepted, amended 2026-12-03 (practices per team) and 2026-12-13 (one squad per format)
- Date: 2026-12-02

## Context

From 2027 the club plays four competitions with two teams: ECC I in the Bundesliga (50 overs) and the Regionalliga T20, ECC II in the Regionalliga (50 overs) and the Verbandsliga T20. In February the Board names the captains; in March it announces the squads: about 15 players per competition, each squad with one captain and one vice-captain (squad planning board, 2026-12-02).

The app was built around the team: each player belongs to one team's squad (`players.squadTeam`), a captain leads one team (`users.captainOf`), and practices, attendance, answers and match squads carry the team, which the website's access rules check (website ADR-0024). With two competitions per team, that model would give one team two captains, and a T20 captain write access to the 50-over squad.

The president decided on 2026-12-02:

- A player is in **one squad of each format per season**: one T20 and one 50-over squad at most. (Amended on 2026-12-13; the first decision allowed one squad per season.)
- **One captain per squad**, four squads, four captains (motion 2024/05: one captain per league).
- A **vice-captain** has captain powers **only while the Board says so**.
- **Each team has one practice a week**, run by its captains: any member may join, the team's squads have priority, and every practice counts for everyone (ADR-0005, R-2). (Amended on 2026-12-03; the first decision made practices the club's, without a team.)
- The Board and the captains see every squad; a player sees their own, with its captain and vice-captain.

## Decision Drivers

- Model the club as it is run, so a captain's tasks and rights follow their squad.
- The website's access rules stay authoritative (ADR-0024 in the website): a captain must not be able to change another squad's records through the API.
- The public website keeps showing ECC I and ECC II: fixtures, standings and team pages do not change.
- One place to edit a squad, its captain and its vice-captain; no field to keep in step with another.

## Considered Options

1. **A season squad per competition** (new collection), holding its players, captain and vice-captain; the squad replaces the team as the app's unit.
2. **Four club "teams"** in the website, one per competition. Rejected: fixtures and standings belong to ECC I and ECC II, so the public site and its league tables would show teams that do not exist.
3. **Keep the team, add a competition filter** to captaincy. Rejected: two captains per team, and team-level access rules would let either captain change both competitions' squads.

## Decision

Option 1.

- **Website: `season-squads`.** One document per competition (the competition carries the season): its ECC `team`, its players, a `captain` and a `viceCaptain` (accounts linked to a player of the squad) and `isViceCaptainStandingIn`. Only the Board writes it. A hook refuses a player who is already in another squad of the same season and format, and a captain or vice-captain who is not in the squad.
- **Captaincy comes from the squads**, not from the account. A member captains a squad if they are its captain, or its vice-captain while standing in. `users.captainOf` and the separate captain role retire (migrated); the Board stays the `admin` role.
- **Access rules follow the squad.** A match squad and the answers for a fixture belong to the fixture's competition squad, set by a hook from the fixture as the team is today. Its captain reads the reasons and picks the match squad; no other captain can.
- **Practices are the team's.** Each team with a season squad has one practice a week, from the week of 1 April while the season has fixtures: on Wednesday before its Saturday match, on Thursday before its Sunday match, else ECC I on Wednesday and ECC II on Thursday (R-1). The app creates them. The captains of the team's squads (or a vice-captain standing in) and the Board check a practice in, marking everyone who came, and decide its correction requests; the 21:00 prompt goes to them.
- **A player's week** shows their squads' matches and every practice; their squads' teams' practices are theirs to answer, any other is open to join. Reminders, the attendance rule and the selection prompts follow the squads and their teams (R-2, R-10).
- **ECC I eligibility** (R-4, motion 2024/06) still applies to the matches of ECC I, read from the fixture's team.
- **The Board's "Season squads" screen** in the app: pick a competition, see every player with their role, add or move players, and choose the captain and vice-captain. A player added to a squad is notified at once, also for next season's squads set up in winter, and their Profile shows the squad, opening a page of its players with its captain and vice-captain.
- **History stays as it is.** Records of 2026 keep their team; the new fields apply from the 2027 season.

## Consequences

- Good: each squad has exactly one captain by construction, and a captain's rights end at their own squad, enforced by the database.
- Good: the public website is unchanged; ECC I and ECC II remain the teams in fixtures and standings.
- Good: practices follow how the club runs them: each team's captains run their own weekly session, and nobody checks in another team's practice.
- Neutral: a squad stores its team, set by the Board with the squad; captaincy access derives the teams a captain may check in from it.
- Bad: a large change across both codebases (data model, access rules, the app's data layer and screens), delivered in three pull requests: the website model and access, the app's data layer, then the Board screen and the player views.
- Bad: access rules now look up the member's squad (a query per request). Mitigation: one indexed lookup, cached for the request.
- Neutral: the 2026 data keeps its team; reports across seasons read both.

## Amendment (2026-12-03): practices per team

The president corrected the practice model: every week ECC I has one practice, run by its captain, and ECC II one, run by theirs; anyone may attend, but the team's squads have priority. The practice day follows the team's match (Saturday → Wednesday, Sunday → Thursday); without a match ECC I practises on Wednesday and ECC II on Thursday; practices start in the first week of April. Check-in and its reminder are for the team's captains and the Board. The Board picks a squad's team when it creates the squad in the app. The decision above is updated accordingly (website: `season-squads.team`, `practice-sessions.team` required again, access by the practice's team).

## Amendment (2026-12-13): one squad of each format

Found in production: the Board could not put a player in both a 50-over and a T20 squad, though the club plays both formats with overlapping players. The president decided that a player is in **at most one squad of each format a season**: one 50-over squad (DCB-Bundesliga Südost, BCV Regionalliga Bayern) and one T20 squad (BCV T20 Regionalliga Bayern, BCV T20 1. Verbandsliga). Two squads of the same format still exclude each other.

- **The format is derived, not stored**: a competition of up to 20 overs an innings (`maxOvers`, already kept for the match report sheet) is T20, a longer one is one-day (`getCompetitionFormat` in `domain/club-rules`, the same rule in the website's `validate-season-squad` hook). Considered: an explicit `format` field on competitions. Rejected for now: a migration, and a second field the Board must keep in step with `maxOvers`.
- **A member has a list of squads** wherever the app had one: the week (both squads' matches and both teams' practices are theirs), the season (a record per squad), attendance (the targets count all their squads' matches; a captain's 80 % target only those of the squads they lead), the profile (a card per squad, each opening its own page) and the jobs (reminders for both; one attendance warning per practice, about their first match).
- **The attendance rule is unchanged**: every practice already counts for everyone (R-2), so a player in squads of two teams meets the rule at either team's practice.
- Neutral: a member in two squads of different teams has two practices a week to answer; each counts, and attending both in one week counts once.
- **A squad exists only while it has players** (also 2026-12-13). The Board removes a squad by taking every player out and saving: the app deletes it on the website, and the competition is back to "not created". A squad stored empty before this rule is treated the same: it is offered for creation on the Board, and nowhere else does it count (no Team switcher entry, no weekly practice for its team). A new squad cannot be created without a player.
