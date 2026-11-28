/**
 * App-admin queries — the numbers and lists behind /admin (canvas rij 9):
 * overview KPIs, games per day, new players, users, crews, feedback inbox
 * and camera access. Admin-only callers (requireAdmin).
 *
 * Exports: getAdminOverview, getAdminUsers, getAdminCrews, getAdminFeedback,
 * getFeedbackItem, getCameraUsers, countNewFeedback, crewPlanLabel,
 * adminPlanChoice, setCrewPlan
 */
import { eq, sql } from "drizzle-orm";
import { db } from "@/lib/db";
import { groups } from "@/lib/db/schema";
import { FOUNDING_UNTIL } from "@/lib/plan";

const TZ = "Europe/Brussels";
/** Crew Pro: €12,99 per 3 months → per month, for the revenue estimate. */
const PRO_PER_MONTH = 12.99 / 3;

type Row = Record<string, unknown>;
const rows = async <T>(q: ReturnType<typeof sql>) => (await db.execute(q)).rows as unknown as T[];
const num = (v: unknown) => Number(v ?? 0);

export async function getAdminOverview() {
  const [k] = await rows<Row>(sql`
    select
      (select count(*) from "user")::int as players,
      (select count(*) from "user" where created_at > now() - interval '7 days')::int as players_week,
      (select count(*) from "group")::int as crews,
      (select count(*) from "group" where created_at > now() - interval '7 days')::int as crews_week,
      (select count(*) from "group" where plan = 'founding' and (pro_until is null or pro_until > now()))::int as founding,
      (select count(*) from "group" where plan = 'pro')::int as paid,
      (select count(*) from "user" where camera_access)::int as camera
  `);
  const days = await rows<{ day: string; n: number }>(sql`
    select to_char(d, 'YYYY-MM-DD') as day,
      (select count(*) from "game" g where (g.played_at at time zone 'UTC' at time zone ${TZ})::date = d::date)::int as n
    from generate_series(((now() at time zone ${TZ})::date - 13)::timestamp, (now() at time zone ${TZ})::date::timestamp, interval '1 day') as d
    order by d
  `);
  const [best] = await rows<{ n: number }>(sql`
    select coalesce(max(n), 0)::int as n from (
      select count(*) as n from "game" group by (played_at at time zone 'UTC' at time zone ${TZ})::date
    ) x
  `);
  const newPlayers = await rows<{ id: string; name: string | null; created_at: Date; crew: string | null; made_it: boolean }>(sql`
    select u.id, u.display_name as name, u.created_at,
      m.name as crew, coalesce(m.created_by = u.id, false) as made_it
    from "user" u
    left join lateral (
      select g.name, g.created_by from "group_member" gm join "group" g on g.id = gm.group_id
      where gm.user_id = u.id order by gm.joined_at asc limit 1
    ) m on true
    where not u.is_guest
    order by u.created_at desc
    limit 4
  `);
  const fb = await rows<{ type: string; n: number }>(sql`select type::text as type, count(*)::int as n from "feedback" where status = 'new' group by type`);
  const paid = num(k.paid);
  return {
    now: Date.now(),
    players: num(k.players),
    playersWeek: num(k.players_week),
    crews: num(k.crews),
    crewsWeek: num(k.crews_week),
    founding: num(k.founding),
    paid,
    proEstimate: Math.round(paid * PRO_PER_MONTH),
    cameraUsers: num(k.camera),
    days: days.map((d) => ({ day: d.day, n: num(d.n) })),
    bestDay: num(best?.n),
    newPlayers: newPlayers.map((p) => ({ ...p, created_at: new Date(p.created_at) })),
    feedback: Object.fromEntries(fb.map((f) => [f.type, num(f.n)])) as Partial<Record<"bug" | "idea" | "other", number>>,
  };
}

export async function countNewFeedback() {
  const [r] = await rows<{ n: number }>(sql`select count(*)::int as n from "feedback" where status = 'new'`);
  return num(r?.n);
}

const like = (q: string) => `%${q.replace(/[%_\\]/g, (c) => `\\${c}`)}%`;

export type AdminUser = { id: string; name: string | null; email: string | null; crews: string | null; camera: boolean; beta: boolean };

/** Signed-up players (no guests), newest first; `q` matches name or email. */
export async function getAdminUsers(q: string | undefined, limit = 100) {
  const where = q ? sql`and (u.display_name ilike ${like(q)} or u.email ilike ${like(q)})` : sql``;
  const [total] = await rows<{ n: number }>(sql`select count(*)::int as n from "user" where not is_guest`);
  const list = await rows<AdminUser>(sql`
    select u.id, u.display_name as name, u.email, u.camera_access as camera, u.beta_opt_in as beta,
      (select string_agg(g.name, ', ' order by gm.joined_at) from "group_member" gm join "group" g on g.id = gm.group_id where gm.user_id = u.id) as crews
    from "user" u
    where not u.is_guest ${where}
    order by u.created_at desc
    limit ${limit}
  `);
  return { total: num(total?.n), list };
}

export type AdminCrew = { id: string; name: string; game: string | null; players: number; games: number; plan: "free" | "founding" | "pro"; pro_until: Date | null; pro_source: string | null };

/** Crews by number of games; `q` matches the name. */
export async function getAdminCrews(q: string | undefined) {
  const where = q ? sql`where g.name ilike ${like(q)}` : sql``;
  const list = await rows<AdminCrew>(sql`
    select g.id, g.name, g.rules->>'game' as game, g.plan::text as plan, g.pro_until, g.pro_source,
      (select count(*) from "group_member" m where m.group_id = g.id)::int as players,
      (select count(*) from "game" x where x.group_id = g.id)::int as games
    from "group" g
    ${where}
    order by games desc, g.created_at desc
  `);
  return list;
}

export function crewPlanLabel(c: Pick<AdminCrew, "plan" | "pro_until">, now = Date.now()) {
  if (c.plan === "pro") return { label: "Pro", pro: true };
  if (c.plan === "founding" && (!c.pro_until || new Date(c.pro_until).getTime() > now)) return { label: "Founding Pro", pro: true };
  return { label: "Free", pro: false };
}

export type FeedbackFilter = "new" | "planned" | "done" | "all";
export const FEEDBACK_FILTER: Record<Exclude<FeedbackFilter, "all">, string[]> = {
  new: ["new"],
  planned: ["under_review", "planned", "in_progress"],
  done: ["done", "declined"],
};

export type AdminFeedback = {
  id: string;
  type: "bug" | "idea" | "other";
  text: string;
  status: string;
  app_info: string | null;
  screenshot_url: string | null;
  created_at: Date;
  user_name: string | null;
  user_email: string | null;
  crew: string | null;
};

const FEEDBACK_SELECT = sql`
  select f.id, f.type::text as type, f.text, f.status::text as status, f.app_info, f.screenshot_url, f.created_at,
    u.display_name as user_name, u.email as user_email, g.name as crew
  from "feedback" f
  left join "user" u on u.id = f.user_id
  left join "group" g on g.id = f.group_id
`;

export async function getAdminFeedback(filter: FeedbackFilter) {
  const where = filter === "all" ? sql`` : sql`where f.status::text in (${sql.join(FEEDBACK_FILTER[filter].map((s) => sql`${s}`), sql`, `)})`;
  const list = await rows<AdminFeedback>(sql`${FEEDBACK_SELECT} ${where} order by f.created_at desc limit 200`);
  return list.map((f) => ({ ...f, created_at: new Date(f.created_at) }));
}

export async function getFeedbackItem(id: string) {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  const [f] = await rows<AdminFeedback>(sql`${FEEDBACK_SELECT} where f.id = ${id}`);
  return f ? { ...f, created_at: new Date(f.created_at) } : null;
}

/** App info from the in-app form: "Version 2.0.0 · iPhone 15 · iOS 19". */
export function parseAppInfo(info: string | null) {
  if (!info) return null;
  const [version, device, os] = info.split(" · ");
  return { version: version?.replace(/^Version\s+/i, "") ?? null, device: device ?? null, os: os ?? null };
}

export type CameraUser = { id: string; name: string | null; crew: string | null; games: number; last_used: Date | null };

/** Everyone with camera access: their first crew, games logged with a
 * camera on their phone, and when they last used it. */
export async function getCameraUsers() {
  const list = await rows<CameraUser>(sql`
    select u.id, u.display_name as name,
      (select g.name from "group_member" gm join "group" g on g.id = gm.group_id where gm.user_id = u.id order by gm.joined_at limit 1) as crew,
      (select count(*) from "camera_game" cg join "camera_session" cs on cs.id = cg.session_id where cs.user_id = u.id)::int as games,
      (select max(cs.updated_at) from "camera_session" cs where cs.user_id = u.id) as last_used
    from "user" u
    where u.camera_access
    order by u.display_name
  `);
  return list.map((c) => ({ ...c, games: num(c.games), last_used: c.last_used ? new Date(c.last_used) : null }));
}

/** What an app admin can set a crew's plan to (Crews page). A paid plan
 * (Stripe / App Store / Google Play) is left to the store and not offered. */
export type AdminPlan = "free" | "founding" | "gift";

/** The admin's choice that matches the crew now, or null when the store
 * manages it (an active Stripe or RevenueCat subscription). */
export function adminPlanChoice(c: Pick<AdminCrew, "plan" | "pro_until" | "pro_source">): AdminPlan | null {
  if (c.pro_source === "stripe" || c.pro_source === "revenuecat") return null;
  if (c.plan === "pro") return "gift";
  if (c.plan === "founding") return c.pro_until && new Date(c.pro_until).getTime() <= Date.now() ? "free" : "founding";
  return "free";
}

/** Free: no Pro. Founding: Pro free until the founding date. Gift: Pro
 * from the admin, no end date. */
export async function setCrewPlan(groupId: string, plan: AdminPlan) {
  const values =
    plan === "free"
      ? { plan: "free" as const, proUntil: null, proSource: null }
      : plan === "founding"
        ? { plan: "founding" as const, proUntil: FOUNDING_UNTIL, proSource: "founding" }
        : { plan: "pro" as const, proUntil: null, proSource: "gift" };
  await db.update(groups).set(values).where(eq(groups.id, groupId));
}
