# Rij 6 – toernooien: bouwplan (v2, gsm + laptop-web)

Bron: canvas rij 6 + `claude/shussapp-brief.md` (29 nov 2026). **Bestaande tabellen uitbreiden, niet herbouwen.** Migratie = **0035** (0032–0034 staan nog open).

## 0. Wat er al is
- `tournament` (format `single_elim` | `double_elim` | `round_robin`, status `setup` | `active` | `completed`), `tournament_entrant` (seed, player1Id, player2Id; guests = gewone `user`-rijen), `tournament_match` (bracket/round/slot + `winnerNext*`/`loserNext*`, gameId). Code: `lib/db/tournaments.ts`, `lib/services/tournaments.ts`, `app/api/v1/tournaments/**`, `mobile/src/app/tournaments/**`.
- Americano/Mexicano = `rotation`, `rotation_player`, `rotation_game`; logica `lib/rotation.ts`.

## 1. Migratie 0035
- `tournament`: format + `poules_ko`, status + `paused`; kolommen mats, planning, pouleCount, teamsThrough, thirdPlace, finalBestOf, rankBy, pointsWin, pointsLoss, mamaBonus, mamaBonusMax, tiebreaks, scoreEntry, shotLogging, teamNames, rules (jsonb), timeLimitMin, publicSlug, countsForElo, tvRotateSec, pausedAt.
- `tournament_entrant`: name, pouleId, sort. Nieuw: `tournament_poule`.
- `tournament_match`: bracket + `poule`, `third_place`; pouleId, mat, queuePos, status (queued|called|playing|entered|confirmed), calledAt, startedAt, endedAt, enteredBy, confirmedBy.
- Nieuw: `tournament_match_edit`, `tournament_organiser`, `tournament_break`, `tournament_follow`.
- `rotation`: sitOuts (even|random), endedEarlyAt; tiebreak-sleutels + `played`, `h2h`.

## 2. Pure logica (`lib/tournament/*`, Vitest)
- `poules.ts` round robin per poule (cirkelmethode, bye bij oneven).
- `planner.ts` next free mat / fixed rounds, "waits for"-uitleg, max gelijktijdig = Σ⌊teams/2⌋.
- `standings.ts` P/W/L/Mama(/Pts), tiebreak-keten.
- `bracket.ts` KO uit poules (A1–B2, B1–A2, …), 3de plaats.
- `confirm.ts` wie mag invullen/bevestigen, 10 min → organisator.
- `rotation.ts` random sit-outs, tiebreaks played/h2h.

## 3. API
PATCH settings · duplicate · entrants CRUD/random/poule/name · call-next · queue reorder · pause · break · result/confirm/reject/edit (log) · start KO · export CSV · organisers · follow · publiek `/t/[slug]`. Live = polling (5 s TV/admin, 10 s gsm).

## 4. Schermen
- Gsm: Events-hub (+ Pro-slot), TSetup, TLive/TPoules/TBracket(+liggend), TResult, TConfirm (Points-regel enkel bij points), TWinner, TMyTeam, TOrganiser, TSettingsPhone, TSpectator, AmSetup/AmRound/AmStandings/AmWinner.
- Web: `/tournaments/[id]/admin/{overview,schedule,results,teams,settings}` (Points-kolom enkel bij points) + `/tournaments/[id]/tv`.

## 5. Volgorde
migratie → logica + tests → API → laptop-admin + TV → gsm → Americano → canvas-labels → push.

## Na te kijken
- `countsForElo`: toernooigames uit Elo houden.
- Oude toernooien (single_elim zonder poules) blijven werken zonder datamigratie.

## Stand (29 nov, niet gecommit)
- ✔ Stap 1 schema (+ `mamasA`/`mamasB` op `tournament_match`; `score_entry` DB-default `everyone` zodat oude toernooien niets moeten bevestigen; nieuwe toernooien krijgen `players`).
- ✔ Stap 2 `lib/tournament/*` + `settings.ts` (validatie, `suggestPoules`) — Vitest groen.
- ✔ Stap 3 API: `lib/db/tournament-live.ts` + `lib/api/tournament.ts` + routes `live`, `call-next`, `queue`, `pause`, `breaks`, `settings`, `entrants/[id]`, `knockout`, `organisers`, `follow`, `export`, `matches/[id]` (POST/PATCH), `matches/[id]/confirm|reject`. `POST /tournaments` neemt v2 (`teams` + `settings`). Rotations: `sitOuts`, `tiebreaks`, `endedEarly`. Zie `docs/api-v1.md`.
- `recordMatchResult` = opslaan + `propagateMatchResult` (poulematches ronden het toernooi nooit af; poules_ko is klaar als alle KO-matches een winnaar hebben).
- **Stap 6 Americano/Mexicano ✔ (Expo, 29 nov)**: `americano/new.tsx` = **AmSetup** (info-kaart, Format Americano/Mexicano, Mats + Rounds met "About 2 hours", Sit-outs Spread evenly/Random, tie-break-volgorde met pijltjes — standaard minst gespeeld → h2h → mamas, wins altijd eerst —, spelerslijst crew + guests met "2 sit out each round", Start). `americano/[id]/index.tsx` + nieuw `components/rotation/AmViews.tsx` = **AmRound** (per mat Done/Playing/Volgende vrije mat, Enter result-sheet: winnaar + mamas per duo, "Sitting out", hint volgende ronde), **AmStandings** (# · Player · Wins · Played, hint uitzitten + tie-break, organisator: End early met bevestiging) en **AmWinner** (beker, kampioen, record/mamas/spelers, podium 2-1-3, Standings / Share). Mobile `RotationView` kreeg `sitOuts`, `endedEarly`, `paused`. Teksten `tl.am*` (EN+NL). tsc mobile groen (op de bekende orientation/typed-routes-fouten na).
  - **Afwijkingen (te beslissen):** geen naamveld in AmSetup (design heeft er geen) → naam = "Americano night" · organisator heeft tandwiel → bestaande manage-pagina (matten/rondes/spelers) · Verwijderen onder het klassement · result-sheet heeft ook "Play it on the mat instead" (mat-logger) · mamas uit de sheet tellen op de eerste speler van het duo · meer games dan matten → kaart "Volgende vrije mat".
  - Oude onderdelen in `components/rotation/RotationScreens.tsx` (LiveTab, FinalView, RoundsTab, Podium, StandingsTable, RotationTabs, RotationHeader) worden niet meer gebruikt (enkel `RoundProgress` door `tv.tsx`) → opkuisen.
  - Nog op de Mac: prettier (`--print-width 200 --object-wrap collapse`) op `mobile/src/app/americano/new.tsx`, `americano/[id]/index.tsx`, `components/rotation/AmViews.tsx`.
- **Stap 7 canvas-labels ✔ (29 nov)**: achter elke rij-6-artboardnaam "· app: gebouwd" / "· app: wijkt af" (web: "· web: …") + teal notitie met de legende. Wijkt af: AmSetup, AmRound, AmStandings, TSpectator, TMyTeam, TOrganiser, TSettingsPhone, TAdminOverview, TAdminSettings. Volgende: push (rij 8).
- **Stap 8 push ✔ (rij 8, 29 nov).**
- **Stap 9 design-ronde ✔ (29 nov nacht):** publieke link (`publicLink` ↔ `publicSlug`, standaard aan; `/t/[slug]` = TV geschaald via `components/tv/TvFrame.tsx`; `lib/public-link.ts` + QR op `/tv/[id]`; Share in TSpectator) · token voor Teams/TV (`POST /api/v1/web-link` → `/auth/app?code=`, `lib/web-handoff.ts`) · tie-breaks slepen (`mobile/src/components/SortableList.tsx`) · Americano: naamveld, mamas per speler, Verwijderen op de manage-pagina · TOrganiser: "Your next match" + Knock-out-kaart. Alle rij-6-labels op "gebouwd". Volgende: testen op de Mac + toestel, committen.
- **Nog niet:** `countsForElo` (Elo-berekening negeert de vlag nog), finale best of 3, Duplicate as template. "Everyone" = iedereen in het toernooi (vroeger: elk crewlid).
- ✔ Stap 4 laptop-admin + TV (web): `/organise/[id]` (Overview), `/schedule`, `/results` (+ `/export` CSV), `/teams`, `/settings` — `app/organise/[tournamentId]/*` + `components/organise/*`; server actions in `actions.ts`, ververst elke 5 s. TV: `/tv/[id]` (`components/tv/TournamentTv.tsx`, wisselt Matches / Poules / Knock-out volgens `tvRotateSec`). Enkel organisatoren (eigenaar, co, maker, crew-admin) zien `/organise`; crewleden zien de TV. Nieuw in de API-laag: `addTeam`, `shuffleTeams`.
- ✔ Stap 5 gsm-schermen (Expo, 29 nov, niet gecommit): alles op `GET /tournaments/{id}/live` (poll 8 s via `mobile/src/lib/useTournamentLive.ts`; types gespiegeld in `mobile/src/lib/db/tournament-live.ts`, pure logica via `@shared/tournament/*`). `/tournaments/[id]` kiest het scherm per rol: afgelopen → **TWinner**, organisator → **TOrganiser**, in een team → **TMyTeam**, anders → **TSpectator**. Nieuw: `tournaments/[id]/live.tsx` (TLive / TPoules / TBracket, liggend → **TBracketLandscape**), `tournaments/[id]/settings.tsx` (TSettingsPhone + Verwijderen), `components/tournament/*` (parts, Matches = MatRow / KoCard / TResult / TConfirm, rol-views, BracketLandscape), `lib/tournament-view.ts`, `lib/tournament-nav.ts` (TV + laptop-admin in de in-app-browser). Herschreven: `tournaments/new.tsx` (TSetup, v2 `poules_ko`), `match/[matchId].tsx` (mat-logger op live), `EventsTab.tsx` (hub: live-kaart met mats + voortgang, New event-sheet, Pro-slot, EmptyEvents). Teksten: namespace `tl` (EN+NL). Server: `crew-events` geeft `progress` voor live toernooien; nieuw `POST /tournaments/{id}/matches/{matchId}/start` ("We're ready", `startMatch`); `LiveMatch.startedAt`.
  - Op de Mac: `cd mobile && npx expo install expo-screen-orientation` (app.json staat nu op `orientation: default` + plugin `initialOrientation: PORTRAIT_UP`, `_layout` lockt portrait; enkel de Knock-out-tab mag draaien) → nieuwe dev-build. `npx expo start` regenereert de typed routes (`/tournaments/[id]/live` en `/settings`).
  - Afwijkingen van het canvas (nog te beslissen): tie-breaks met pijltjes i.p.v. slepen (zoals Americano-manage) · TMyTeam heeft rechtsboven een knop naar de planning (anders geen weg naar poules/knock-out) · organisator die zelf speelt ziet TOrganiser, niet TMyTeam · "Start knock-out" ook op TOrganiser · Teams (TOrganiser) en TV openen de webpagina (inloggen op het web nodig?) · Share in TSpectator deelt de TV-link · geen worp-per-worp-weergave in "Live now".
- Ingang naar `/organise` en `/tv` komt bij de gsm-schermen (TOrganiser "Open TV screen", laptop-link).


## Afwijkingen beslist (29 nov avond)
- **Ok zo:** Elo meteen / bracket na bevestiging · mamas op de match · oude toernooien zonder bevestiging · geen worp-per-worp in Live now · kaart "Volgende vrije mat" (Americano).
- **Design volgt de app:** "Start knock-out" (TAdminOverview + TOrganiser) · TMyTeam planning-knop rechtsboven · Americano tandwiel naar manage · "Play it on the mat instead" in de result-sheet · alle rij-8-afwijkingen.
- **Design + code (te bouwen):** TOrganiser voor een spelende organisator met kaart "Jouw volgende match" · `publicSlug` + toggle (TAdminSettings + TSettingsPhone) + **QR-code op het TV-scherm** + Share in TSpectator deelt de publieke link · Teams/TV vanuit de app via kortlopende token (geen web-login) · AmSetup optioneel naamveld (standaard "Americano · <datum>") · Verwijderen (Americano) naar de manage-pagina · **mamas per speler** in de Americano-result-sheet (nu op de eerste speler van het duo).
- **Enkel code:** tie-breaks slepen i.p.v. pijltjes (AmSetup + TSettingsPhone).
- Notifications-inbox (rij 8) = v2.1.
- Migratie 0035 = `drizzle/0035_tournaments_v2_push.sql` (gegenereerd 29 nov, additief).
