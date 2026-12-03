/**
 * Demo data for App Store screenshots and App Review
 *
 * Creates a demo player (Lars) with two fictional crews full of history:
 * "Kot 12" (Pro, ±150 games since mid-August, busy in December) and
 * "Weekend Crew" (±30 games), plus comments and reactions. Idempotent: the
 * demo crews (found by invite code) and their games are wiped and rebuilt
 * on every run; demo players are upserted by e-mail.
 *
 * Run: npx tsx --env-file=.env scripts/seed-demo.ts
 * Screenshots: DEV_APP_LOGIN=1 + dev login in the app as demo@shussapp.be.
 * App Review: reviewer signs in with Apple and joins with code KTDEMX.
 */
import { randomUUID } from "node:crypto";
import { eq, inArray } from "drizzle-orm";
import { db } from "@/lib/db";
import { gameComments, gameReactions, games, gameTeamPlayers, gameTeams, groupMembers, groups, shots, users } from "@/lib/db/schema";

const MAIN_CODE = process.env.DEMO_CODE ?? "KTDEMX";
const SIDE_CODE = "WKNDMX";
const DEMO_EMAIL = "demo@shussapp.be";

// Fictional names only (see brief). skill = win tendency, mama = mamas per game.
const PLAYERS = [
  { name: "Lars", email: DEMO_EMAIL, skill: 1.6, mama: 0.6 },
  { name: "Robbe", skill: 1.35, mama: 0.3 },
  { name: "Lena", skill: 1.15, mama: 0.6 },
  { name: "Senne", skill: 1.0, mama: 0.4 },
  { name: "Mila", skill: 1.05, mama: 0.7 },
  { name: "Tuur", skill: 0.9, mama: 0.35 },
  { name: "Ines", skill: 0.85, mama: 0.5 },
  { name: "Vic", skill: 0.8, mama: 0.25 },
  { name: "Fien", skill: 0.95, mama: 0.45, guest: true },
  { name: "Kobe", skill: 0.75, mama: 0.3, guest: true },
] as const;
const SIDE = ["Lars", "Jade", "Wout", "Arne", "Bas"];
const SIDE_EXTRA = [
  { name: "Jade", skill: 1.1, mama: 0.4 },
  { name: "Wout", skill: 0.95, mama: 0.5 },
  { name: "Arne", skill: 1.0, mama: 0.3 },
  { name: "Bas", skill: 0.85, mama: 0.45 },
];

const COMMENTS = ["Rematch tomorrow 😤", "That last mama 💀", "Unreal comeback", "Who let them win this one?", "Kruipen is a lifestyle", "Next time we take the mat by the window"];
const REACTIONS = ["fire", "laugh", "beer", "skull"] as const;

let seed = 12;
const rnd = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
const pick = <T,>(a: readonly T[]) => a[Math.floor(rnd() * a.length)];
const shuffle = <T,>(a: readonly T[]) => [...a].sort(() => rnd() - 0.5);
const poisson = (l: number) => { let k = 0, p = 1; const L = Math.exp(-l); do { k++; p *= rnd(); } while (p > L); return k - 1; };

type P = { id: string; name: string; skill: number; mama: number };

async function upsertPlayer(p: { name: string; email?: string; guest?: boolean }) {
  const email = p.email ?? `${p.name.toLowerCase()}.demo@shussapp.be`;
  if (p.guest) {
    const [u] = await db.insert(users).values({ name: p.name, isGuest: true }).returning();
    return u.id;
  }
  const [u] = await db.insert(users).values({ name: p.name, email }).onConflictDoUpdate({ target: users.email, set: { name: p.name } }).returning();
  return u.id;
}

async function wipe(code: string) {
  const crew = await db.query.groups.findFirst({ where: eq(groups.inviteCode, code), columns: { id: true } });
  if (!crew) return;
  const members = await db.select({ id: users.id }).from(groupMembers).innerJoin(users, eq(users.id, groupMembers.userId)).where(eq(groupMembers.groupId, crew.id));
  await db.delete(games).where(eq(games.groupId, crew.id));
  await db.delete(groups).where(eq(groups.id, crew.id));
  const guestIds = (await db.select({ id: users.id, g: users.isGuest }).from(users).where(inArray(users.id, members.map((m) => m.id).concat(["00000000-0000-0000-0000-000000000000"])))).filter((u) => u.g).map((u) => u.id);
  if (guestIds.length) await db.delete(users).where(inArray(users.id, guestIds));
}

async function logGame(groupId: string, createdBy: string, teams: P[][], playedAt: Date) {
  const strength = teams.map((t) => t.reduce((s, p) => s + p.skill, 0) / t.length);
  const winner = rnd() < strength[0] / (strength[0] + strength[1]) ? 0 : 1;
  const gameId = randomUUID();
  await db.insert(games).values({ id: gameId, groupId, createdBy, matType: teams[0].length === 1 ? "2" : "4", playedAt });
  for (let i = 0; i < 2; i++) {
    const teamId = randomUUID();
    await db.insert(gameTeams).values({ id: teamId, gameId, teamLabel: i === 0 ? "A" : "B", finalRank: i === winner ? 1 : 2, kruip: i !== winner && rnd() < 0.08 });
    for (const p of teams[i]) {
      const gtpId = randomUUID();
      await db.insert(gameTeamPlayers).values({ id: gtpId, gameTeamId: teamId, userId: p.id });
      const n = poisson(p.mama);
      if (n) await db.insert(shots).values(Array.from({ length: n }, () => ({ gameTeamPlayerId: gtpId, fieldHit: "mama" as const, timestamp: playedAt })));
    }
  }
  return gameId;
}

/** Game nights between `from` and today: more nights in December. */
async function playNights(groupId: string, owner: string, players: P[], nights: number, fromDaysAgo: number, maxGames: number) {
  const ids: string[] = [];
  const days = new Set<number>();
  while (days.size < nights) {
    const d = rnd() < 0.35 ? Math.floor(rnd() * 2) : Math.floor(rnd() * fromDaysAgo); // ~35% in the last days
    days.add(d);
  }
  for (const d of [...days].sort((a, b) => b - a)) {
    const start = new Date();
    start.setDate(start.getDate() - d);
    start.setHours(20 + Math.floor(rnd() * 2), Math.floor(rnd() * 60), 0, 0);
    if (start > new Date()) start.setDate(start.getDate() - 1);
    const present = shuffle(players).slice(0, Math.max(4, Math.floor(players.length * (0.5 + rnd() * 0.5))));
    const count = 3 + Math.floor(rnd() * (maxGames - 2));
    for (let g = 0; g < count; g++) {
      const at = new Date(start.getTime() + g * (18 + rnd() * 10) * 60_000);
      const s = shuffle(present);
      const teams = rnd() < 0.12 ? [[s[0]], [s[1]]] : [[s[0], s[1]], [s[2], s[3]]];
      ids.push(await logGame(groupId, owner, teams, at));
    }
  }
  return ids;
}

async function crew(name: string, code: string, ownerId: string, players: P[], pro: boolean, startDaysAgo: number) {
  const created = new Date(Date.now() - startDaysAgo * 86_400_000);
  const [g] = await db.insert(groups).values({ name, inviteCode: code, createdBy: ownerId, createdAt: created, plan: pro ? "pro" : "free", proSource: pro ? "gift" : null }).returning();
  await db.insert(groupMembers).values(players.map((p) => ({ groupId: g.id, userId: p.id, joinedAt: created, role: p.id === ownerId ? ("admin" as const) : ("member" as const) })));
  return g.id;
}

async function main() {
  await wipe(MAIN_CODE);
  await wipe(SIDE_CODE);

  const main: P[] = [];
  for (const p of PLAYERS) main.push({ id: await upsertPlayer(p), name: p.name, skill: p.skill, mama: p.mama });
  const lars = main[0];
  const side: P[] = [lars];
  for (const p of SIDE_EXTRA) side.push({ id: await upsertPlayer(p), name: p.name, skill: p.skill, mama: p.mama });

  const kot = await crew("Kot 12", MAIN_CODE, lars.id, main, true, 110);
  const kotGames = await playNights(kot, lars.id, main, 30, 105, 7);
  const wknd = await crew("Weekend Crew", SIDE_CODE, side[1].id, side, false, 60);
  const wkndGames = await playNights(wknd, side[1].id, side.filter((p) => SIDE.includes(p.name)), 7, 55, 5);

  // Social: comments + reactions on the latest games.
  const accounts = main.filter((p) => !PLAYERS.find((x) => x.name === p.name && "guest" in x));
  for (const gameId of kotGames.slice(-12)) {
    if (rnd() < 0.5) await db.insert(gameComments).values({ gameId, userId: pick(accounts).id, text: pick(COMMENTS) });
    for (const p of shuffle(accounts).slice(0, 1 + Math.floor(rnd() * 3))) await db.insert(gameReactions).values({ gameId, userId: p.id, reaction: pick(REACTIONS) }).onConflictDoNothing();
  }

  console.log(`Kot 12: ${kotGames.length} games (code ${MAIN_CODE}) · Weekend Crew: ${wkndGames.length} games · login ${DEMO_EMAIL}`);
  process.exit(0);
}

main().catch((e) => { console.error(e); process.exit(1); });
