/**
 * Tournament organiser › Teams — Route: /organise/[tournamentId]/teams
 *
 * Design: canvas rij 6 "Toernooi-admin – teams". One column per poule with
 * its teams (name + players), dragged between poules before the start,
 * Edit for the name, Random teams and Add team, and a hint on who enters
 * scores and how many matches fit at once. Server component.
 */
import { and, eq } from "drizzle-orm";
import { AdminHeader } from "@/components/admin/AdminUi";
import { ActionButton } from "@/components/organise/ActionButton";
import { AddTeamDialog } from "@/components/organise/AddTeamDialog";
import { OrganiseIcon } from "@/components/organise/OrganiseIcon";
import { TeamsBoard, type BoardPoule } from "@/components/organise/TeamsBoard";
import { plural } from "@/components/organise/OrganiseUi";
import { db } from "@/lib/db";
import { groupMembers, users } from "@/lib/db/schema";
import { addTeamAction, moveTeamAction, renameTeamAction, shuffleTeamsAction } from "../actions";
import { loadOrganise } from "../load";

const SCORES = {
  organisers: "Only organisers enter scores.",
  players: "Every player can enter scores, guests excepted; the other team confirms.",
  everyone: "Everyone in the tournament can enter scores, guests excepted.",
} as const;

export default async function OrganiseTeamsPage({ params }: Readonly<{ params: Promise<{ tournamentId: string }> }>) {
  const live = await loadOrganise(params);
  const started = live.matches.some((m) => m.status !== "queued" || m.winner);
  const board: BoardPoule[] = live.poules.length
    ? live.poules.map((p) => ({ id: p.id, label: `Poule ${p.label}`, teams: p.teams.map((id) => live.teams.find((t) => t.id === id)!).map((t) => ({ id: t.id, name: t.name, players: t.players })) }))
    : [{ id: null, label: "Teams", teams: live.teams.map((t) => ({ id: t.id, name: t.name, players: t.players })) }];

  const playing = new Set(live.teams.flatMap((t) => t.players.map((p) => p.id)));
  const crew = await db
    .select({ id: users.id, name: users.name })
    .from(groupMembers)
    .innerJoin(users, eq(users.id, groupMembers.userId))
    .where(and(eq(groupMembers.groupId, live.groupId)));
  const free = crew.filter((u) => !playing.has(u.id)).map((u) => ({ id: u.id, name: u.name ?? "Player" }));

  const sizes = [...new Set(live.poules.map((p) => p.teams.length))];
  const fit =
    live.poules.length && sizes.length === 1
      ? ` ${live.poules.length} poules of ${sizes[0]} = max ${live.stats.maxConcurrent} matches at once${live.stats.maxConcurrent < live.stats.mats ? "; smaller poules fill more mats (Settings → Poules)" : ""}.`
      : "";

  return (
    <>
      <AdminHeader
        title="Teams"
        sub={`${plural(live.teams.length, "team")}${live.poules.length ? ` in ${plural(live.poules.length, "poule")}` : ""}.${live.poules.length ? " Drag a team to another poule before the start." : ""}${live.settings.teamNames === "teams" ? " Teams can also name themselves (Settings → Team names)." : ""}`}
      >
        {!started && (
          <ActionButton action={shuffleTeamsAction.bind(null, live.id)} confirm="Give every player a new random partner? Team names are cleared.">
            <OrganiseIcon name="shuffle" size={16} />
            Random teams
          </ActionButton>
        )}
        {!started && live.format === "poules_ko" && <AddTeamDialog players={free} add={addTeamAction.bind(null, live.id)} />}
      </AdminHeader>

      <TeamsBoard poules={board} canMove={!started} rename={renameTeamAction.bind(null, live.id)} move={moveTeamAction.bind(null, live.id)} />

      <span className="text-[13px] leading-snug text-muted">
        {SCORES[live.settings.scoreEntry]}
        {fit}
      </span>
    </>
  );
}
