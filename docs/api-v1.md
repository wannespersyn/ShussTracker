# Shussapp API v1 (mobile app)

The Expo app talks to the same Next.js backend as the website, through
`/api/v1`. All logic and rules live in the backend; the app only displays data.

## Conventions

- **Auth:** send `Authorization: Bearer <token>` (from a sign-in endpoint).
  Tokens last 90 days and are extended automatically while the app is used.
- **Language:** send `Accept-Language: nl` or `en`. Error messages, push
  notifications and achievement names follow it.
- **Errors:** always `{ "error": { "code", "message" } }` with a 4xx/5xx status.
  `401 unauthorized` → sign in again. `message` is safe to show for 400s.
- **Dates** are ISO strings. **Photos:** `photoPath` is relative to the API
  host; load it with the bearer header (`GET /api/game-photo/{gameId}`).

## Endpoints

| Method | Path | Body | Returns |
| --- | --- | --- | --- |
| POST | `/auth/google` | `{ idToken }` | `{ token, expiresAt, created, user, crews }` |
| POST | `/auth/apple` | `{ identityToken, fullName? }` | same |
| POST | `/auth/logout` | `{ pushToken? }` | 204 |
| GET | `/me` | | `{ user, crews }` |
| PATCH | `/me` | `{ name }` | `{ user, crews }` |
| DELETE | `/me` | `{ confirm: "DELETE" }` | 204 (account deletion) |
| POST / PATCH / DELETE | `/me/push-token` | `{ token, platform }` / `{ token, muted: ("badges"\|"games"\|"tournaments"\|"crew"\|"wrapped")[] }` / `{ token }` | `{ muted }` / `{ muted }` / 204 |
| GET / POST / DELETE | `/me/notifications` | — (`?count=1` → only `{ unread }`) / — / — | `{ items: { id, kind, title, body, url, createdAt, read }[], unread }` (newest first, max 100, last 30 days) / 204 (all read) / 204 (cleared) |
| DELETE | `/me/notifications/{id}` | — | 204 (own item only) |
| GET | `/me/badges?lang=` | | `{ badges, got, total, points, crews, card }` — your 48 badges over all crews (got in any crew, earliest unlock); `card` = Christmas card over all crews (`rows`, `star`, `snowDay`, `snowWins`, `mistletoeWith`, `crewMama`, `myMama`, `open`, `daysLeft`, `kingsOpen`) or null |
| GET | `/crews/{id}/badges?userId=&lang=` | | `{ crew, badges, got, total, points, rank, board, card }` — 48 badges in one crew (tiers incl. `mythic`, sections incl. `days`, `form`, `card`), Christmas card of that player |
| GET / POST | `/crews` | — / `{ name }` | `{ crews }` / `{ crewId }` |
| POST | `/crews/join` | `{ code }` | `{ crewId }` |
| GET | `/crews/{id}` | | `{ crew, insights, season, seasonInsights, tree, guests, tournaments, events, cameras }` — `crew.rules` is the parsed ruleset (lib/rules.ts); `tree` = Christmas card "Deck the tree" during the season `{ mama, need, mine, got }` (Home bar) or null |
| PATCH / DELETE | `/crews/{id}` | owner: `{ name?, rules? }` (rules: game, theme, jokers, emptyRoundsForAll, shootingBoxBonus, upsideDownDoubles, centerZone; invalid values fall back to the game's defaults) / — | 204 |
| POST | `/crews/{id}/invite-code` | owner | `{ inviteCode }` |
| DELETE | `/crews/{id}/members/{userId}` | owner | 204 (a guest without games is deleted) |
| GET | `/crews/{id}/feed?limit=25` | | `{ games }` |
| GET | `/crews/{id}/recap` | | `{ crewName, monthly, season }` |
| POST | `/crews/{id}/leave` | | 204 (409 for the owner) |
| POST | `/crews/{id}/guests` | `{ name }` | `{ userId, claimToken }` |
| POST | `/claim` | `{ code }` | 204 |
| POST | `/games` | `{ groupId, matType, teams, shotsByPlayer }` | `{ gameId }` |
| GET / DELETE | `/games/{id}` | | `{ game, comments, reactions }` / 204 |
| POST | `/games/{id}/comments` | `{ text }` | `{ comments }` |
| DELETE | `/games/{id}/comments/{commentId}` | | 204 (own comments) |
| POST | `/games/{id}/reactions` | `{ reaction }` | `{ added, reactions }` |
| POST | `/games/{id}/photo` | multipart `photo` (≤ 4 MB) | `{ photoPath }` |
| GET | `/players/{id}?crewId=&scope=all` | | `{ player, crew, stats, achievements, nemesis, opponents, extras, badges, wrapped, overall }` — `scope=all` (own profile only): `overall` = summed over all crews + `eloByCrew` (Elo, rank of ranked, games, Elo this month per crew); `extras` over every crew; `badges` merged with `perCrew: true` |
| GET | `/players/{a}/vs/{b}` | | `{ a, b, crew, aWins, bWins, meetings }` |
| GET | `/stats` | | Deep stats payload |
| POST | `/tournaments` | v2: `{ groupId, name, format: poules_ko \| single_elim \| round_robin, teams: [{ players, name? }], settings? }` · legacy: `{ groupId, name, format, entrantPairs }` | `{ tournamentId }` |
| GET | `/tournaments/{id}` | | `{ tournament }` |
| POST | `/tournaments/{id}/matches/{matchId}` | `{ winnerEntrantId, mamasByPlayer? \| mamasA?, mamasB?, shotsByPlayer?, kruip? }` | `{ gameId, status }` — `status` "entered" = waits for the other team |
| PATCH | `/tournaments/{id}/matches/{matchId}` | same as POST | organiser edits a result (logged); 409 `too_late` once the next KO match started |
| POST | `/tournaments/{id}/matches/{matchId}/confirm` | | other team / organiser confirms; winner moves on |
| POST | `/tournaments/{id}/matches/{matchId}/reject` | | "Something's wrong": result + game dropped, match back on its mat |
| POST | `/tournaments/{id}/matches/{matchId}/start` | | "We're ready": a called match is now playing — its players or an organiser |
| GET | `/tournaments/{id}/live` | | `{ tournament }` — v2 read model (`mobile/src/lib/db/tournament-live.ts` mirrors the type): settings, teams, poules + standings, matches, mat plan, stats, viewer (poll 5–10 s) |
| POST | `/tournaments/{id}/call-next` | `{ mat? }` | `{ called: [{ matchId, mat }] }` — organisers |
| PUT | `/tournaments/{id}/queue` | `{ matchIds }` | queue order — organisers |
| POST | `/tournaments/{id}/pause` | `{ paused }` | organisers |
| POST | `/tournaments/{id}/breaks` | `{ durationMin, startsAt? }` | 201 — organisers |
| PATCH | `/tournaments/{id}/settings` | any of lib/tournament/settings.ts | organisers; `pouleCount` only before the first match; `publicLink` on/off sets `publicSlug` (public page `/t/{slug}`, QR on the TV) |
| POST | `/web-link` | `{ path }` | `{ url }` — one-time link (2 min) that opens `/tv/{id}` or `/organise/{id}/…` signed in (via `/auth/app?code=`) |
| PATCH | `/tournaments/{id}/entrants/{entrantId}` | `{ name?, pouleId? }` | team name (setting teamNames) / move poule (organisers, before start) |
| POST | `/tournaments/{id}/knockout` | | builds the knock-out from the poules (A1–B2, …) — organisers |
| POST / DELETE | `/tournaments/{id}/organisers` | `{ userId }` | add / remove a co-organiser |
| PUT | `/tournaments/{id}/follow` | `{ entrantId, follow, notify? }` | follow a team as spectator |
| GET | `/tournaments/{id}/export` | | text/csv of all results — organisers |
| GET / POST | `/feedback` | — / `{ type, text, groupId? }` | `{ ideas }` / 201 |
| POST | `/feedback/{id}/vote` | | `{ ideas }` |

`POST /games` teams: `[{ label?, playerIds, finalRank }]`; 2-mat = 2 teams of 1,
4-mat = 2 teams of 2, 8-mat = 4 teams of 2; ranks 1..n. Shots:
`[{ playerId, fieldHit: "1" | "2" | "3" | "mama" | "miss" }]`.

## Server configuration

| Env var | What |
| --- | --- |
| `GOOGLE_CLIENT_IDS` | iOS + Android OAuth client ids (comma-separated) |
| `APPLE_CLIENT_IDS` | the app's bundle id |
| `EXPO_ACCESS_TOKEN` | optional, if Expo push security is enabled |

Database: migrations `0011` (push language) and `0012` (`app_push_token`).
