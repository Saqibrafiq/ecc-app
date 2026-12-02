# 0008. Season squads per competition replace team squads

- Status: accepted
- Date: 2026-12-02

## Context

From 2027 the club plays four competitions with two teams: ECC I in the Bundesliga (50 overs) and the Regionalliga T20, ECC II in the Regionalliga (50 overs) and the Verbandsliga T20. In February the Board names the captains; in March it announces the squads: about 15 players per competition, each squad with one captain and one vice-captain (squad planning board, 2026-12-02).

The app was built around the team: each player belongs to one team's squad (`players.squadTeam`), a captain leads one team (`users.captainOf`), and practices, attendance, answers and match squads carry the team, which the website's access rules check (website ADR-0024). With two competitions per team, that model would give one team two captains, and a T20 captain write access to the 50-over squad.

The president decided on 2026-12-02:

- A player is in **one squad per season**.
- **One captain per squad**, four squads, four captains (motion 2024/05: one captain per league).
- A **vice-captain** has captain powers **only while the Board says so**.
- **Practices belong to the club**: designated sessions that any member may join; they count for everyone (ADR-0005, R-2).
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

- **Website: `season-squads`.** One document per competition (the competition carries the season): its players, a `captain` and a `viceCaptain` (accounts linked to a player of the squad) and `isViceCaptainStandingIn`. Only the Board writes it. A hook refuses a player who is already in another squad of the same season, and a captain or vice-captain who is not in the squad.
- **Captaincy comes from the squads**, not from the account. A member captains a squad if they are its captain, or its vice-captain while standing in. `users.captainOf` and the separate captain role retire (migrated); the Board stays the `admin` role.
- **Access rules follow the squad.** A match squad and the answers for a fixture belong to the fixture's competition squad, set by a hook from the fixture as the team is today. Its captain reads the reasons and picks the match squad; no other captain can.
- **Practices are the club's.** They carry no team or squad. The app creates one practice on the Wednesday before a weekend with a Saturday match and one on the Thursday before a Sunday match, once each, whichever squads play (R-1). Any captain (or a vice-captain standing in) or the Board checks a practice in, marking everyone who came.
- **A player's week** shows their squad's matches and every practice. Reminders, the attendance rule and the selection prompts follow the squad (R-2, R-10).
- **ECC I eligibility** (R-4, motion 2024/06) still applies to the matches of ECC I, read from the fixture's team.
- **The Board's "Season squads" screen** in the app: pick a competition, see every player with their role, add or move players, and choose the captain and vice-captain. A player added to a squad is notified with its captain and vice-captain.
- **History stays as it is.** Records of 2026 keep their team; the new fields apply from the 2027 season.

## Consequences

- Good: each squad has exactly one captain by construction, and a captain's rights end at their own squad, enforced by the database.
- Good: the public website is unchanged; ECC I and ECC II remain the teams in fixtures and standings.
- Good: practices are simpler: one per day, for everyone, as the club runs them.
- Bad: a large change across both codebases (data model, access rules, the app's data layer and screens), delivered in three pull requests: the website model and access, the app's data layer, then the Board screen and the player views.
- Bad: access rules now look up the member's squad (a query per request). Mitigation: one indexed lookup, cached for the request.
- Neutral: the 2026 data keeps its team; reports across seasons read both.
