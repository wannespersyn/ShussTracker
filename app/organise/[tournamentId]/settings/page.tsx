/**
 * Tournament organiser › Settings — Route: /organise/[tournamentId]/settings
 *
 * Design: canvas rij 6 "Toernooi-admin – instellingen". Every setting the
 * organiser chooses (lib/tournament/settings.ts), co-organisers, and the
 * tournament rules starting from the crew's house rules. Server component
 * that loads the data; the form is SettingsForm.
 */
import { and, eq } from "drizzle-orm";
import { AdminHeader } from "@/components/admin/AdminUi";
import { SettingsForm } from "@/components/organise/SettingsForm";
import { db } from "@/lib/db";
import { groupMembers, groups, users } from "@/lib/db/schema";
import { parseRuleset } from "@/lib/rules";
import { saveSettingsAction, setOrganiserAction } from "../actions";
import { loadOrganise } from "../load";

export default async function OrganiseSettingsPage({ params }: Readonly<{ params: Promise<{ tournamentId: string }> }>) {
  const live = await loadOrganise(params);
  const [crew] = await db.select({ name: groups.name, rules: groups.rules }).from(groups).where(eq(groups.id, live.groupId)).limit(1);
  const house = parseRuleset(crew?.rules);
  const members = await db
    .select({ userId: users.id, name: users.name })
    .from(groupMembers)
    .innerJoin(users, eq(users.id, groupMembers.userId))
    .where(and(eq(groupMembers.groupId, live.groupId), eq(users.isGuest, false)));
  const orgIds = new Set(live.organisers.map((o) => o.userId));
  const started = live.matches.some((m) => m.status !== "queued" || m.winner);

  return (
    <>
      <AdminHeader title="Settings" sub={`${live.name} · changes apply from the next match`} />
      <SettingsForm
        tournamentName={live.name}
        format={live.format}
        started={started}
        pouleCount={live.poules.length}
        initial={live.settings}
        crewRules={{ joker: house.jokers > 0, adFundumAfter: house.emptyRoundsForAll, extraThrowFromBox: house.shootingBoxBonus }}
        crewName={crew?.name ?? "crew"}
        organisers={live.organisers}
        candidates={members.filter((m) => !orgIds.has(m.userId)).map((m) => ({ userId: m.userId, name: m.name ?? "Player" }))}
        save={saveSettingsAction.bind(null, live.id)}
        setOrganiser={setOrganiserAction.bind(null, live.id)}
      />
    </>
  );
}
