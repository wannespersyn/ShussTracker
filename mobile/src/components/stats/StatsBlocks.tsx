/**
 * StatsBlocks
 *
 * One block of the player-built stats page, built to the design (Stats):
 * a raised card with a muted label and meta, a condensed number with its
 * unit and a line under it. With "Compare" on, every block gets an extra
 * row for the other player and a verdict ("You ahead"). Blocks: Elo chart
 * (tap the line for a game), win %, games, win streak, kruipen, mamas,
 * mama rate, best game, mama streak, form per night (tap a night), best
 * partner, duo chemistry, mama leaderboard — and the older blocks that are
 * no longer in the library but still show in saved screens (your nights,
 * head-to-head, crew records, crew ranking) in the same style.
 *
 * Exports: StatsBlockView, BlockCtx
 * Data: a StatsScope from the website's lib/stats-scope.ts (and one for the
 * compared player).
 */
import { useState } from "react";
import { Pressable, StyleSheet, Text, View, type GestureResponderEvent, type LayoutChangeEvent } from "react-native";
import { router } from "expo-router";
import Svg, { Circle, Line, Path } from "react-native-svg";
import type { StatsGame } from "@/lib/db/stats";
import type { StatsBlock } from "@shared/stats-layout";
import { sessionsOf, mineOf, type StatsScope } from "@shared/stats-scope";
import { format, type Dictionary } from "@/lib/i18n";
import { colors, fonts } from "@/theme";

export type BlockCtx = {
  s3: Dictionary["s3"];
  rec: Dictionary["sb"]["rec"];
  name: (id: string) => string;
  playerId: string;
  /** "You", or the picked player's name. */
  meName: string;
  /** The compared player, when Compare is on. */
  cmp: { id: string; name: string; s: StatsScope } | null;
  /** "christmas season", "30 days", … for block metas. */
  periodWord: string;
  /** Where the Elo chart starts ("1 Dec"). */
  from: string;
  date: (iso: string) => string;
  dayNum: (iso: string) => string;
  weekday: (iso: string) => string;
  dateTime: (iso: string) => string;
};

const signed = (n: number) => `${n > 0 ? "+" : ""}${n}`;

function Head({ label, meta, pro }: { label: string; meta?: string; pro?: boolean }) {
  return (
    <View style={s.head}>
      <Text style={s.label} numberOfLines={1}>
        {label}
      </Text>
      {pro && <Text style={s.pro}>PRO</Text>}
      {meta ? (
        <Text style={s.meta} numberOfLines={1}>
          {meta}
        </Text>
      ) : null}
    </View>
  );
}

type StatProps = {
  label: string;
  meta?: string;
  value: string | number;
  unit?: string;
  sub: string;
  tone?: string;
  bar?: { pct: number; color: string };
  other?: { value: string | number; unit?: string } | null;
  verdict?: { mine: number; theirs: number; lowerBetter?: boolean } | null;
  ctx: BlockCtx;
};

/** The design's number block, with the compare row and verdict. */
function Stat({ label, meta, value, unit, sub, tone = colors.cream, bar, other, verdict, ctx }: StatProps) {
  const { s3, cmp } = ctx;
  let v: { text: string; win: boolean } | null = null;
  if (cmp && verdict && verdict.mine !== verdict.theirs) {
    const win = verdict.lowerBetter ? verdict.mine < verdict.theirs : verdict.mine > verdict.theirs;
    v = { text: format(s3.ahead, { name: win ? ctx.meName : cmp.name }), win };
  }
  return (
    <View style={s.pad}>
      <Head label={label} meta={meta} />
      <View style={{ gap: 6 }}>
        <View style={s.valueRow}>
          <Text style={[s.big, { color: tone }]} numberOfLines={1}>
            {value}
          </Text>
          {unit ? <Text style={s.unit}>{unit}</Text> : null}
        </View>
        {bar && (
          <View style={s.thin}>
            <View style={[s.thinFill, { width: `${Math.max(0, Math.min(100, bar.pct))}%`, backgroundColor: bar.color }]} />
          </View>
        )}
        <Text style={s.sub} numberOfLines={2}>
          {sub}
        </Text>
      </View>
      {cmp && other && (
        <View style={s.cmpRow}>
          <View style={s.cmpDot} />
          <Text style={s.cmpName} numberOfLines={1}>
            {cmp.name}
          </Text>
          <Text style={[s.cmpVal, { color: tone }]}>
            {other.value}
            {other.unit ? <Text style={s.cmpUnit}>{other.unit}</Text> : null}
          </Text>
        </View>
      )}
      {v && <Text style={[s.verdict, v.win ? { backgroundColor: colors.upBg, color: colors.mint } : { backgroundColor: colors.chip, color: colors.muted }]}>{v.text}</Text>}
    </View>
  );
}

/** % of player-games in the scope's games with at least one mama. */
function crewMamaRate(sc: StatsScope) {
  let slots = 0;
  let hit = 0;
  for (const g of sc.games)
    for (const t of g.teams)
      for (const u of t.userIds) {
        slots++;
        if ((t.shots[u]?.risk ?? 0) > 0) hit++;
      }
  return slots ? Math.round((hit / slots) * 100) : 0;
}

export function StatsBlockView({ block, s: sc, ctx }: { block: StatsBlock; s: StatsScope; ctx: BlockCtx }) {
  const { s3, cmp, name } = ctx;
  const size = block.size;
  const o = cmp?.s ?? null;
  const games = sc.mine.length;

  switch (block.kind) {
    case "elo":
      return <EloBlock sc={sc} ctx={ctx} size={size} />;
    case "winPct":
      return (
        <Stat
          ctx={ctx}
          label={s3.b.winPct}
          meta={format(s3.nGames, { n: games })}
          value={sc.winPct}
          unit="%"
          sub={format(s3.wl, { w: sc.wins, l: sc.losses })}
          bar={{ pct: sc.winPct, color: colors.mint }}
          other={o && { value: o.winPct, unit: "%" }}
          verdict={o && { mine: sc.winPct, theirs: o.winPct }}
        />
      );
    case "games":
      return (
        <Stat
          ctx={ctx}
          label={s3.b.games}
          meta={ctx.periodWord}
          value={games}
          sub={format(s3.nNights, { n: sc.nights.length })}
          other={o && { value: o.mine.length }}
          verdict={o && { mine: games, theirs: o.mine.length }}
        />
      );
    case "kruipen":
      return (
        <Stat
          ctx={ctx}
          label={s3.b.kruipen}
          value={sc.kruipen}
          unit="×"
          sub={format(s3.crewAvg, { v: sc.crewKruipAvg.toFixed(1) })}
          other={o && { value: o.kruipen, unit: "×" }}
          verdict={o && { mine: sc.kruipen, theirs: o.kruipen, lowerBetter: true }}
        />
      );
    case "mamas":
      return (
        <Stat
          ctx={ctx}
          label={s3.b.mamas}
          meta={sc.mamaRank > 0 ? format(s3.inCrew, { n: sc.mamaRank }) : undefined}
          value={sc.mamas}
          tone={colors.red}
          sub={format(s3.perGame, { v: sc.mamaPerGame.toFixed(2) })}
          other={o && { value: o.mamas }}
          verdict={o && { mine: sc.mamas, theirs: o.mamas }}
        />
      );
    case "streak":
      return (
        <Stat
          ctx={ctx}
          label={s3.b.streak}
          meta={format(s3.longest, { n: sc.streak.best })}
          value={sc.streak.current}
          sub={s3.inRowNow}
          other={o && { value: o.streak.current }}
          verdict={o && { mine: sc.streak.current, theirs: o.streak.current }}
        />
      );
    case "bestGame": {
      const b = sc.bestGame;
      return (
        <Stat
          ctx={ctx}
          label={s3.b.bestGame}
          value={b?.n ?? 0}
          unit={s3.mamasUnit}
          tone={colors.red}
          sub={b ? (b.partners.length ? format(s3.whenWith, { d: ctx.date(b.at), p: b.partners.map(name).join(" & ") }) : ctx.date(b.at)) : s3.noneYet}
          other={o && { value: o.bestGame?.n ?? 0, unit: s3.mamasUnit }}
          verdict={o && { mine: b?.n ?? 0, theirs: o.bestGame?.n ?? 0 }}
        />
      );
    }
    case "mamaStreak":
      return (
        <Stat
          ctx={ctx}
          label={s3.b.mamaStreak}
          value={sc.mamaStreak}
          unit={s3.nightsUnit}
          tone={colors.red}
          sub={s3.mamaStreakSub}
          other={o && { value: o.mamaStreak, unit: s3.nightsUnit }}
          verdict={o && { mine: sc.mamaStreak, theirs: o.mamaStreak }}
        />
      );
    case "bestPartner": {
      const p = sc.bestPartner;
      return (
        <Stat
          ctx={ctx}
          label={s3.b.bestPartner}
          meta={p ? format(s3.pctWon, { p: p.pct }) : undefined}
          value={p ? name(p.id) : "—"}
          sub={p ? format(s3.together, { w: p.w, l: p.l }) : s3.notEnough}
          other={o && { value: o.bestPartner ? name(o.bestPartner.id) : "—" }}
        />
      );
    }
    case "form":
      return <FormBlock sc={sc} ctx={ctx} size={size} />;
    case "mamaRate": {
      const rows: { label: string; v: number; color: string; mine: boolean }[] = [{ label: ctx.meName, v: sc.mamaRate, color: colors.red, mine: true }];
      if (o && cmp) rows.push({ label: cmp.name, v: o.mamaRate, color: colors.soft, mine: false });
      rows.push({ label: s3.crewAvgRow, v: crewMamaRate(sc), color: colors.dimmer, mine: false });
      const max = Math.max(30, ...rows.map((r) => r.v));
      return (
        <View style={[s.pad, { gap: 12 }]}>
          <Head label={s3.b.mamaRate} meta={s3.perGameMeta} />
          {rows.map((r) => (
            <View key={r.label} style={s.rateRow}>
              <Text numberOfLines={1} style={[s.rateName, r.mine ? { color: colors.cream, fontFamily: fonts.bodyBold } : null]}>
                {r.label}
              </Text>
              <View style={[s.track, { height: 8, borderRadius: 4 }]}>
                <View style={{ height: 8, borderRadius: 4, width: `${Math.round((r.v / max) * 100)}%`, backgroundColor: r.color }} />
              </View>
              <Text style={[s.rateVal, !r.mine && { color: colors.muted }]}>{`${r.v}%`}</Text>
            </View>
          ))}
          <Text style={s.sub}>{s3.mamaRateFoot}</Text>
        </View>
      );
    }
    case "crewMama": {
      const list = sc.crewMamaBoard.slice(0, size === "L" ? 5 : 4);
      const max = Math.max(1, ...list.map((r) => r.v));
      return (
        <View style={s.list}>
          <Head label={s3.b.crewMama} meta={ctx.periodWord} />
          <View style={{ height: 8 }} />
          {list.length === 0 && <Text style={[s.sub, { paddingBottom: 8 }]}>{s3.noGames}</Text>}
          {list.map((r, i) => {
            const mine = r.id === ctx.playerId;
            const them = cmp?.id === r.id;
            return (
              <View key={r.id} style={s.rowLine}>
                <Text style={s.rank}>{i + 1}</Text>
                <Text numberOfLines={1} style={[s.rowName, { flex: 1 }, mine || them ? { fontFamily: fonts.bodyBold, color: colors.cream } : { color: colors.soft }]}>
                  {mine ? ctx.meName : name(r.id)}
                </Text>
                <View style={[s.track, { width: 60, flex: 0 }]}>
                  <View style={{ height: 4, borderRadius: 2, width: `${Math.round((r.v / max) * 100)}%`, backgroundColor: mine ? colors.red : them ? colors.soft : colors.dimmer }} />
                </View>
                <Text style={[s.rowNum, { width: 28 }]}>{r.v}</Text>
              </View>
            );
          })}
        </View>
      );
    }
    case "partners": {
      const list = sc.partners.slice(0, size === "L" ? 5 : 3);
      return (
        <View style={s.list}>
          <Head label={s3.b.partners} meta={s3.partnersMeta} pro />
          <View style={{ height: 8 }} />
          {list.length === 0 && <Text style={[s.sub, { paddingBottom: 8 }]}>{s3.notEnough}</Text>}
          {list.map((r) => (
            <PctRow key={r.id} label={name(r.id)} rec={`${r.w}–${r.l}`} pct={r.pct} />
          ))}
        </View>
      );
    }
    // Older blocks: not in the library any more, still shown in saved screens.
    case "nights": {
      const list = sc.nights.slice(0, size === "L" ? 8 : 4);
      return (
        <View style={s.list}>
          <Head label={s3.b.nights} meta={format(s3.nNights, { n: sc.nights.length })} />
          <View style={{ height: 8 }} />
          {list.length === 0 && <Text style={[s.sub, { paddingBottom: 8 }]}>{s3.noGames}</Text>}
          {list.map((n) => (
            <View key={n.key} style={s.rowLine}>
              <Text style={[s.rowName, { flex: 1 }]} numberOfLines={1}>{`${ctx.weekday(n.at)} ${ctx.date(n.at)}`}</Text>
              <Text style={s.rowSmall}>{format(s3.formLine, { w: n.w, l: n.n - n.w, e: signed(n.elo) })}</Text>
              <Text style={[s.rowNum, { width: 40, color: n.elo > 0 ? colors.mint : n.elo < 0 ? colors.red : colors.muted }]}>{signed(n.elo)}</Text>
            </View>
          ))}
        </View>
      );
    }
    case "h2h": {
      const list = sc.rivals.slice(0, size === "S" ? 2 : size === "M" ? 3 : 6);
      return (
        <View style={s.list}>
          <Head label={s3.b.h2h} meta={s3.h2hMeta} />
          <View style={{ height: 8 }} />
          {list.length === 0 && <Text style={[s.sub, { paddingBottom: 8 }]}>{s3.noGames}</Text>}
          {list.map((r) => (
            <PctRow key={r.id} label={`vs ${name(r.id)}`} rec={`${r.w}–${r.l}`} pct={r.n ? Math.round((r.w / r.n) * 100) : 0} />
          ))}
        </View>
      );
    }
    case "records": {
      const cats = [
        [ctx.rec.kruipen, sc.records.kruipen],
        [ctx.rec.mama, sc.records.mama],
        [ctx.rec.streak, sc.records.streak],
        [ctx.rec.games, sc.records.games],
      ] as const;
      return (
        <View style={s.list}>
          <Head label={s3.b.records} meta={ctx.periodWord} />
          <View style={{ height: 8 }} />
          {cats.map(([k, rows]) => (
            <View key={k} style={s.rowLine}>
              <Text style={[s.rowSmall, { width: 96 }]} numberOfLines={1}>
                {k}
              </Text>
              <Text style={[s.rowName, { flex: 1 }, rows[0]?.id === ctx.playerId && { color: colors.gold, fontFamily: fonts.bodyBold }]} numberOfLines={1}>
                {rows[0] ? (rows[0].id === ctx.playerId ? ctx.meName : name(rows[0].id)) : "—"}
              </Text>
              <Text style={s.rowNum}>{rows[0]?.v ?? ""}</Text>
            </View>
          ))}
        </View>
      );
    }
    case "crewRanking": {
      const list = sc.ranking.slice(0, size === "L" ? 10 : 5);
      return (
        <View style={s.list}>
          <Head label={s3.b.crewRanking} meta={ctx.periodWord} pro />
          <View style={{ height: 8 }} />
          {list.map((r, i) => {
            const mine = r.id === ctx.playerId;
            return (
              <View key={r.id} style={s.rowLine}>
                <Text style={s.rank}>{i + 1}</Text>
                <Text numberOfLines={1} style={[s.rowName, { flex: 1 }, mine ? { fontFamily: fonts.bodyBold, color: colors.cream } : { color: colors.soft }]}>
                  {mine ? ctx.meName : name(r.id)}
                </Text>
                <Text style={[s.rowNum, { width: 52 }]}>{r.elo}</Text>
                <Text style={[s.rowNum, { width: 40, fontSize: 13, color: r.change > 0 ? colors.mint : r.change < 0 ? colors.red : colors.muted }]}>{signed(r.change)}</Text>
              </View>
            );
          })}
        </View>
      );
    }
  }
}

function PctRow({ label, rec, pct }: { label: string; rec: string; pct: number }) {
  return (
    <View style={[s.rowLine, { height: 40, gap: 10 }]}>
      <Text numberOfLines={1} style={[s.rowName, { flex: 1 }]}>
        {label}
      </Text>
      <Text style={[s.rowSmall, { width: 44, textAlign: "right" }]}>{rec}</Text>
      <View style={[s.track, { width: 92, flex: 0 }]}>
        <View style={{ height: 4, borderRadius: 2, width: `${pct}%`, backgroundColor: pct >= 50 ? colors.mint : colors.dimmer }} />
      </View>
      <Text style={[s.rowNum, { width: 38, fontSize: 14 }]}>{`${pct}%`}</Text>
    </View>
  );
}

// ---- Elo ----

function EloBlock({ sc, ctx, size }: { sc: StatsScope; ctx: BlockCtx; size: StatsBlock["size"] }) {
  const { s3, cmp } = ctx;
  const [picked, setPicked] = useState<string | null>(null);
  const pickedGame = picked ? sc.games.find((g) => g.id === picked) : undefined;
  const pickedPoint = picked ? sc.curve.pts.find((p) => p.g === picked) : undefined;
  const H = size === "L" ? 120 : 64;
  const o = cmp?.s.curve ?? null;
  return (
    <View style={[s.pad, { paddingBottom: 12 }]}>
      <Head label={s3.b.elo} meta={ctx.periodWord} />
      <View style={{ flexDirection: "row", alignItems: "flex-end", gap: 16 }}>
        <View style={{ gap: 2 }}>
          <View style={s.legend}>
            <View style={[s.legendLine, { backgroundColor: colors.gold }]} />
            <Text style={s.sub}>{ctx.meName}</Text>
          </View>
          <View style={s.valueRow}>
            <Text style={[s.big, { fontSize: 38, lineHeight: 40 }]}>{sc.curve.now}</Text>
            {sc.curve.pts.length > 0 && <Text style={[s.delta, { color: sc.curve.change >= 0 ? colors.mint : colors.red }]}>{signed(sc.curve.change)}</Text>}
          </View>
        </View>
        {cmp && o && (
          <View style={{ gap: 2 }}>
            <View style={s.legend}>
              <View style={[s.legendLine, { backgroundColor: colors.soft }]} />
              <Text style={s.sub} numberOfLines={1}>
                {cmp.name}
              </Text>
            </View>
            <View style={s.valueRow}>
              <Text style={[s.big, { fontSize: 26, lineHeight: 28, color: colors.soft }]}>{o.now}</Text>
              {o.pts.length > 0 && <Text style={[s.delta, { fontSize: 13, color: o.change >= 0 ? colors.mint : colors.red }]}>{signed(o.change)}</Text>}
            </View>
          </View>
        )}
        <Text style={[s.sub, { marginLeft: "auto", paddingBottom: 4 }]}>{format(s3.peak, { n: sc.curve.peak })}</Text>
      </View>
      {sc.curve.pts.length < 2 ? (
        <Text style={[s.sub, { textAlign: "center", paddingVertical: H / 3 }]}>{s3.tooFew}</Text>
      ) : (
        <EloChart sc={sc} other={o} h={H} picked={picked} onPick={setPicked} />
      )}
      <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
        <Text style={s.meta}>{ctx.from}</Text>
        <Text style={s.meta}>{s3.today}</Text>
      </View>
      {pickedGame && pickedPoint && <GameDetail game={pickedGame} playerId={ctx.playerId} delta={pickedPoint.d} when={ctx.dateTime(pickedGame.playedAt)} ctx={ctx} />}
    </View>
  );
}

/** The design's chart: grid lines, a tinted area under the line, the
 * compared player dashed, the last point ringed. Tap / drag picks a game. */
function EloChart({ sc, other, h, picked, onPick }: { sc: StatsScope; other: StatsScope["curve"] | null; h: number; picked: string | null; onPick: (id: string) => void }) {
  const [w, setW] = useState(0);
  const W = 320;
  const pts = sc.curve.pts;
  const values = [sc.curve.start, ...pts.map((p) => p.r)];
  const oValues = other && other.pts.length ? [other.start, ...other.pts.map((p) => p.r)] : [];
  const all = [...values, ...oValues];
  const lo = Math.min(...all) - 6;
  const hi = Math.max(...all) + 6;
  const y = (v: number) => Math.round((h - 4 - ((v - lo) / (hi - lo)) * (h - 10)) * 10) / 10;
  const x = (i: number, n: number) => Math.round(((i * W) / Math.max(1, n - 1)) * 10) / 10;
  const line = "M" + values.map((v, i) => `${x(i, values.length)} ${y(v)}`).join(" L");
  const area = `${line} L${W} ${h} L0 ${h} Z`;
  const oLine = oValues.length > 1 ? "M" + oValues.map((v, i) => `${x(i, oValues.length)} ${y(v)}`).join(" L") : null;
  const pickedIdx = picked ? pts.findIndex((p) => p.g === picked) : -1;
  const last = values.length - 1;

  function pickAt(e: GestureResponderEvent) {
    if (!w) return;
    const i = Math.round((e.nativeEvent.locationX / w) * last) - 1;
    const p = pts[Math.min(pts.length - 1, Math.max(0, i))];
    if (p) onPick(p.g);
  }

  return (
    <View
      onLayout={(e: LayoutChangeEvent) => setW(e.nativeEvent.layout.width)}
      onStartShouldSetResponder={() => true}
      onResponderGrant={pickAt}
      onResponderMove={pickAt}
      style={{ height: h }}
    >
      <Svg width="100%" height={h} viewBox={`0 0 ${W} ${h}`} preserveAspectRatio="none">
        {[0.25, 0.5, 0.75].map((f) => (
          <Line key={f} x1={0} x2={W} y1={Math.round(h * f)} y2={Math.round(h * f)} stroke={colors.line} strokeWidth={1} />
        ))}
        <Path d={area} fill={colors.tint} />
        {oLine && <Path d={oLine} fill="none" stroke={colors.soft} strokeWidth={1.6} strokeDasharray="4 4" strokeLinejoin="round" opacity={0.8} />}
        <Path d={line} fill="none" stroke={colors.gold} strokeWidth={2.2} strokeLinejoin="round" strokeLinecap="round" />
        {pickedIdx >= 0 && (
          <>
            <Line x1={x(pickedIdx + 1, values.length)} x2={x(pickedIdx + 1, values.length)} y1={0} y2={h} stroke={colors.lineStrong} strokeWidth={1} />
            <Circle cx={x(pickedIdx + 1, values.length)} cy={y(values[pickedIdx + 1])} r={3.5} fill={colors.gold} />
          </>
        )}
        <Circle cx={x(last, values.length)} cy={y(values[last])} r={3.5} fill={colors.surface} stroke={colors.gold} strokeWidth={2} />
      </Svg>
    </View>
  );
}

function GameDetail({ game, playerId, delta, when, ctx }: { game: StatsGame; playerId: string; delta: number; when: string; ctx: BlockCtx }) {
  const { s3, name } = ctx;
  const mine = game.teams.find((x) => x.userIds.includes(playerId))!;
  const partners = mine.userIds.filter((u) => u !== playerId).map(name);
  const opponents = game.teams.filter((x) => x !== mine).map((x) => x.userIds.map(name).join(" & "));
  return (
    <Pressable onPress={() => router.push({ pathname: "/game/[id]", params: { id: game.id } })} style={s.detail} accessibilityLabel={s3.openGame}>
      <View style={[s.resDot, { backgroundColor: mine.won ? colors.mint : colors.loss }]} />
      <View style={{ flex: 1 }}>
        <Text numberOfLines={1} style={[s.rowName, { fontSize: 14 }]}>
          {(partners.length > 0 ? `${s3.with} ${partners.join(" & ")} · ` : "") + `vs ${opponents.join(", ")}`}
        </Text>
        <Text style={s.sub}>{when}</Text>
      </View>
      <Text style={[s.rowNum, { color: delta >= 0 ? colors.mint : colors.red }]}>{signed(delta)}</Text>
    </Pressable>
  );
}

// ---- Form per night ----

function FormBlock({ sc, ctx, size }: { sc: StatsScope; ctx: BlockCtx; size: StatsBlock["size"] }) {
  const { s3, cmp } = ctx;
  const list = sc.nights.slice(0, size === "L" ? 8 : 6).reverse();
  const [sel, setSel] = useState<number | null>(null);
  const mid = size === "L" ? 80 : 64;
  const fh = mid * 2;
  const oByDay = new Map((cmp?.s.nights ?? []).map((n) => [ctx.date(n.at), n]));
  const max = Math.max(1, ...list.map((n) => Math.abs(n.elo)), ...list.map((n) => Math.abs(oByDay.get(ctx.date(n.at))?.elo ?? 0)));
  const sc2 = (mid - 18) / max;
  const total = list.reduce((a, n) => a + n.elo, 0);
  const si = Math.min(sel ?? list.length - 1, list.length - 1);
  const night = list[si];
  // That night's results, oldest first.
  const dots = night
    ? (sessionsOf(sc.mine.map((m) => m.g)).find((ss) => ss[0].id === night.key) ?? []).map((g) => mineOf([g], ctx.playerId)[0]?.team.won ?? false)
    : [];
  const on = night ? oByDay.get(ctx.date(night.at)) : undefined;

  return (
    <View style={[s.pad, { gap: 12 }]}>
      <Head label={s3.b.form} meta={list.length ? format(s3.formMeta, { e: signed(total), n: list.length }) : undefined} />
      {cmp && (
        <View style={{ flexDirection: "row", gap: 14 }}>
          <View style={s.legend}>
            <View style={[s.legendSq, { backgroundColor: colors.gold }]} />
            <Text style={s.sub}>{ctx.meName}</Text>
          </View>
          <View style={s.legend}>
            <View style={[s.legendSq, { backgroundColor: colors.soft, opacity: 0.6 }]} />
            <Text style={s.sub}>{cmp.name}</Text>
          </View>
        </View>
      )}
      {list.length === 0 ? (
        <Text style={s.sub}>{s3.noGames}</Text>
      ) : (
        <>
          <View style={{ height: fh }}>
            <View style={{ position: "absolute", left: 0, right: 0, top: mid, height: 1, backgroundColor: colors.lineStrong }} />
            <View style={{ flexDirection: "row", gap: 6, flex: 1 }}>
              {list.map((n, k) => {
                const hgt = Math.max(3, Math.round(Math.abs(n.elo) * sc2));
                const up = n.elo > 0;
                const oN = oByDay.get(ctx.date(n.at));
                const oh = oN ? Math.max(3, Math.round(Math.abs(oN.elo) * sc2)) : 0;
                const tone = up ? colors.mint : colors.red;
                return (
                  <Pressable key={n.key} onPress={() => setSel(k)} accessibilityLabel={ctx.date(n.at)} style={{ flex: 1, height: fh, borderRadius: 8, backgroundColor: k === si ? colors.tint : "transparent" }}>
                    <View style={{ position: "absolute", left: cmp ? "6%" : "20%", width: cmp ? "50%" : "60%", top: up ? mid - hgt : mid, height: hgt, borderRadius: 4, backgroundColor: tone }} />
                    {cmp && oN && <View style={{ position: "absolute", right: "6%", width: "36%", top: oN.elo > 0 ? mid - oh : mid, height: oh, borderRadius: 4, backgroundColor: colors.soft, opacity: 0.45 }} />}
                    <Text style={[s.barLabel, { top: up ? mid - hgt - 16 : mid + hgt + 3, color: tone }]}>{signed(n.elo)}</Text>
                  </Pressable>
                );
              })}
            </View>
          </View>
          <View style={{ flexDirection: "row", gap: 6, marginTop: -6 }}>
            {list.map((n, k) => (
              <Text key={n.key} style={[s.day, k === si && { color: colors.gold, fontFamily: fonts.bodyBold }]}>
                {ctx.dayNum(n.at)}
              </Text>
            ))}
          </View>
          {night && (
            <View style={s.selRow}>
              <View style={{ flex: 1 }}>
                <Text style={[s.rowName, { fontSize: 14 }]}>{`${ctx.weekday(night.at)} ${ctx.date(night.at)}`}</Text>
                <Text style={s.sub} numberOfLines={2}>
                  {format(s3.formLine, { w: night.w, l: night.n - night.w, e: signed(night.elo) }) +
                    (night.mama ? format(night.mama > 1 ? s3.lineMamas : s3.lineMama, { n: night.mama }) : "") +
                    (cmp ? (on ? ` · ${cmp.name} ${on.w}–${on.n - on.w}` : format(s3.didntPlay, { name: cmp.name })) : "")}
                </Text>
              </View>
              <View style={{ flexDirection: "row", gap: 3 }}>
                {dots.map((won, i) => (
                  <View key={i} style={{ width: 10, height: 10, borderRadius: 3, backgroundColor: won ? colors.mint : colors.loss }} />
                ))}
              </View>
            </View>
          )}
        </>
      )}
    </View>
  );
}

const s = StyleSheet.create({
  pad: { padding: 16, gap: 10 },
  list: { paddingHorizontal: 16, paddingTop: 16, paddingBottom: 8 },
  head: { flexDirection: "row", alignItems: "baseline", gap: 8 },
  label: { flexShrink: 1, fontFamily: fonts.bodyMedium, fontSize: 13, color: colors.muted },
  meta: { marginLeft: "auto", flexShrink: 1, fontFamily: fonts.body, fontSize: 12, color: colors.dimmer },
  pro: { paddingHorizontal: 6, paddingVertical: 1, borderRadius: 6, overflow: "hidden", backgroundColor: colors.tint, color: colors.gold, fontFamily: fonts.bodyBold, fontSize: 12, letterSpacing: 0.7 },
  valueRow: { flexDirection: "row", alignItems: "baseline", gap: 3 },
  big: { flexShrink: 1, fontFamily: fonts.headBold, fontSize: 34, lineHeight: 36, color: colors.cream, fontVariant: ["tabular-nums"] },
  unit: { fontFamily: fonts.bodySemi, fontSize: 15, color: colors.muted },
  delta: { marginLeft: 3, fontFamily: fonts.bodySemi, fontSize: 14 },
  sub: { fontFamily: fonts.body, fontSize: 12, color: colors.muted },
  thin: { height: 3, borderRadius: 2, backgroundColor: colors.chip },
  thinFill: { height: 3, borderRadius: 2 },
  cmpRow: { flexDirection: "row", alignItems: "center", gap: 6, paddingTop: 8, marginTop: -2, borderTopWidth: 1, borderTopColor: colors.line },
  cmpDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: colors.soft, opacity: 0.6 },
  cmpName: { flex: 1, fontFamily: fonts.body, fontSize: 12, color: colors.muted },
  cmpVal: { fontFamily: fonts.bodyBold, fontSize: 15, fontVariant: ["tabular-nums"] },
  cmpUnit: { fontFamily: fonts.bodySemi, fontSize: 12, color: colors.muted },
  verdict: { alignSelf: "flex-start", paddingHorizontal: 8, paddingVertical: 2, borderRadius: 6, overflow: "hidden", fontFamily: fonts.bodyBold, fontSize: 12 },
  legend: { flexDirection: "row", alignItems: "center", gap: 6 },
  legendLine: { width: 10, height: 2, borderRadius: 1 },
  legendSq: { width: 10, height: 10, borderRadius: 3 },
  track: { flex: 1, height: 4, borderRadius: 2, backgroundColor: colors.chip, overflow: "hidden" },
  rateRow: { flexDirection: "row", alignItems: "center", gap: 10 },
  rateName: { width: 64, fontFamily: fonts.bodyMedium, fontSize: 13, color: colors.muted },
  rateVal: { width: 40, textAlign: "right", fontFamily: fonts.bodyBold, fontSize: 14, color: colors.cream, fontVariant: ["tabular-nums"] },
  rowLine: { flexDirection: "row", alignItems: "center", gap: 8, height: 38, borderTopWidth: 1, borderTopColor: colors.line },
  rank: { width: 22, fontFamily: fonts.body, fontSize: 12, color: colors.dimmer, fontVariant: ["tabular-nums"] },
  rowName: { fontFamily: fonts.bodyMedium, fontSize: 15, color: colors.cream },
  rowSmall: { fontFamily: fonts.body, fontSize: 12, color: colors.muted, fontVariant: ["tabular-nums"] },
  rowNum: { textAlign: "right", fontFamily: fonts.bodyBold, fontSize: 15, color: colors.cream, fontVariant: ["tabular-nums"] },
  barLabel: { position: "absolute", left: 0, right: 0, textAlign: "center", fontFamily: fonts.bodyBold, fontSize: 12, fontVariant: ["tabular-nums"] },
  day: { flex: 1, textAlign: "center", fontFamily: fonts.bodyMedium, fontSize: 12, color: colors.dimmer },
  selRow: { flexDirection: "row", alignItems: "center", gap: 10, paddingTop: 10, borderTopWidth: 1, borderTopColor: colors.line },
  detail: { flexDirection: "row", alignItems: "center", gap: 10, paddingHorizontal: 12, paddingVertical: 10, borderRadius: 12, backgroundColor: colors.deep },
  resDot: { width: 10, height: 10, borderRadius: 3 },
});
