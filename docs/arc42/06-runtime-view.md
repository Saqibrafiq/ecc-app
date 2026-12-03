# 6. Runtime View

## 6.1 The club's week

```mermaid
sequenceDiagram
  autonumber
  participant GHA as GitHub Actions (hourly)
  participant App as ECC App server
  participant CMS as Payload CMS
  participant Push as Push services
  actor Player
  actor Captain
  actor Admin

  Note over GHA,App: Monday, first tick after 11:00 (Europe/Berlin); daily at 11:00 until answered
  GHA->>App: POST /api/jobs/tick (signed)
  App->>CMS: Fixtures of the week per team
  App->>App: club-rules: practice day per team (Sat → Wed, Sun → Thu)
  App->>CMS: Create practice sessions (idempotent)
  App->>Push: "This week: match Sat vs …, practice Wed. Are you in?"
  Push-->>Player: Notification
  Player->>App: Going / Not going (+ reason)
  App->>CMS: Save availability response

  Note over GHA,App: Practice day, first tick after 21:00
  GHA->>App: tick
  App->>Push: "Mark today's practice: 9 said going"
  Push-->>Captain: Notification
  Captain->>App: Attended / absent, add walk-ins
  App->>CMS: Save attendance
  App->>Push: Countdown to players who missed ("attend 2 of the next 3")

  Note over GHA,App: Availability closes (end of Tuesday, or as extended); the squad is picked after practice, announced by end of Thursday
  GHA->>App: tick
  App->>Push: "Pick your squad: 14 going, 12 eligible"
  Push-->>Captain: Notification
  Captain->>App: Select squad, submit
  App->>CMS: Save squad (submitted)
  App->>Push: "Squad for Saturday waiting for approval"
  Push-->>Admin: Notification
  Admin->>App: Approve
  App->>CMS: Squad approved
  App->>Push: "You are selected for Saturday" / "Not selected this time"
  Push-->>Player: Notification
```

Every scheduled step is idempotent: a step records what it did, so a second tick in the same hour, or a delayed tick, does nothing twice (ADR-0004).

## 6.2 The hourly tick

```mermaid
sequenceDiagram
  participant GHA as GitHub Actions
  participant Route as /api/jobs/tick
  participant CMS as Payload CMS
  participant Push as Push services

  GHA->>Route: POST, x-jobs-timestamp + HMAC signature
  Route->>Route: Signature valid and less than 5 minutes old (real time)?
  Route->>CMS: The week: fixtures, practices (created if missing), squads, members, answers
  Route->>Route: plan-notifications(now): reminders, check-in and selection prompts, squad notices, attendance warnings
  Route->>CMS: Devices of the recipients; keys already in notification-log
  loop Each new notification
    Route->>CMS: Claim its key in notification-log (unique)
    Route->>Push: Send to each device, in the device's language
  end
  Route-->>GHA: Report (due, already sent, sent, deliveries)
```

A tick asks for everything due now, so a late or skipped tick catches up, and a second tick finds every key taken (QS-5, QS-6). A notification is claimed before it is sent: a failed push is not retried. Reminders repeat daily, and the app shows open tasks on its own screens, so nothing depends on one push arriving.

The same tick also runs straight after a change (ADR-0004, amendment): when a captain submits a squad or records a practice, and after each Board decision, the server action schedules it with `after()` once its response has gone out. The Board hears of a handed-in squad, the captain of a returned one, and every player who said Going whether they were picked, within seconds; players held back by the attendance rule hear what they still need as soon as the practice is recorded. Squad notices carry the website's status stamp in their key, so a squad submitted again after a return is announced again, exactly once.

## 6.3 Captain checks in a practice and selects the squad

The captain works as themselves: the website's access rules check every selection is for the season squad they lead, and only its team's captains may check in a practice (ADR-0008); a guard lets a captain only submit a squad, never approve or change it after submitting: only the Board reopens it (ADR-0024 in the website).

```mermaid
sequenceDiagram
  autonumber
  actor C as Captain
  participant App as ECC App (server)
  participant CMS as Website (Payload)

  C->>App: Open the practice's check-in (on practice day)
  App->>CMS: Practice, its Going answers, attendance so far (as the captain)
  App-->>C: Squad list, Going players ticked
  C->>App: Save check-in (who came)
  App->>CMS: Create or flip attendance records, mark the practice recorded
  C->>App: Open the match's squad
  App->>CMS: Squad (created open by the service account if missing), last announced squad, answers, season attendance
  App-->>C: Going players with eligibility; nobody preselected
  C->>App: Tap 11 players, then the 12th man (asked for in a sheet), optional reserves
  C->>App: Submit for approval
  App->>App: Check the squad against the club rules (R-12) and each player's eligibility
  App->>CMS: Save the picks, status submitted: locked until the Board reopens it
```

## 6.4 The Board reviews a squad

The Board approves or sends back; it never changes the captain's picks. Each decision is checked against the squad's current status on the server, so two admins working at once cannot approve a squad that was just sent back.

```mermaid
sequenceDiagram
  autonumber
  actor B as Board member
  participant App as ECC App (server)
  participant CMS as Website (Payload)

  B->>App: Open the Board
  App->>CMS: The week's fixtures, their squads' status and deadline (as the admin)
  App-->>B: Squads waiting for approval first
  B->>App: Open a squad
  App-->>B: The picks in order, the deadline, players a rule blocks
  opt Before the announcement
    B->>App: Extend the deadline / allow an exception
    App->>CMS: Update the squad's deadline or exceptions
  end
  alt Approve
    B->>App: Approve and announce
    App->>CMS: status approved, approvedAt
  else Send back
    B->>App: Send back with a note
    App->>CMS: status returned, note: the captain can change the squad again
  end
```

## 6.5 A player asks for an attendance correction

```mermaid
sequenceDiagram
  autonumber
  actor P as Player
  actor C as Captain
  participant App as ECC App (server)
  participant CMS as Website (Payload)

  P->>App: "I was there" on a missed practice, with a note
  App->>CMS: Create the request (as the player; only for themselves)
  C->>App: Open the Team screen
  App->>CMS: The team's open requests
  C->>App: Accept
  App->>CMS: status accepted
  CMS->>CMS: Mark the player present at the practice (same transaction)
  P->>App: Open Attendance: "Corrected by your captain"
```

## 6.6 Further scenarios

Added with their slices: first-run install guide; answering from a notification; selection notices after approval; captain records no-shows; captain opens Spielerpasses on match day.
