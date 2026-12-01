/**
 * CrewSetup
 *
 * The "Find your crew" flow from the design (CrewJoin): pick join or start.
 * Join: type the 6-letter code in six boxes, see which crew it is (name,
 * game, players) and join it. Start: name → game → house rules →
 * "ready" with the crew code to share. A guest can also claim the games
 * they played before signing up. Shown to users without a crew (NoCrew)
 * and from "Join or start another crew". On finish the user's crew list is
 * reloaded and the new crew selected. The look is not picked here: it is
 * per user (Settings → Appearance).
 *
 * Data: GET/POST /api/v1/crews/join, POST /api/v1/crews,
 *       PATCH + GET /api/v1/crews/[id], POST /api/v1/claim
 */
import { useEffect, useRef, useState, type ComponentRef, type ReactNode } from "react";
import { Pressable, Share, StyleSheet, TextInput, View } from "react-native";
import Animated, { FadeIn, FadeInDown } from "react-native-reanimated";
import * as Clipboard from "expo-clipboard";
import Svg, { Circle, Path, Rect } from "react-native-svg";
import { api, apiUrl, ApiError } from "@/api/client";
import { useAuth } from "@/auth/AuthProvider";
import { useCrew } from "@/lib/crew";
import { useTour } from "@/lib/tour";
import { format, useT } from "@/lib/i18n";
import { rulesFor, type GameKind, type Ruleset } from "@/lib/rules";
import { BackButton, Button, Card, ChoiceCard, Kicker, StepBar, Toggle, Txt } from "@/components/ui";
import { colors, fonts, creamA } from "@/theme";

type View_ = "choose" | "join" | "name" | "game" | "rules" | "made" | "claim";
type Preview = { crewId: string; name: string; game: GameKind; members: number };

const initials = (name: string) =>
  name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? "")
    .join("") || "?";

function Icon({ d, children }: { d?: string; children?: ReactNode }) {
  return (
    <Svg width={24} height={24} viewBox="0 0 24 24" fill="none" stroke={colors.gold} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
      {d ? <Path d={d} /> : children}
    </Svg>
  );
}
const JoinIcon = () => (
  <Icon>
    <Circle cx={9} cy={8} r={3.5} />
    <Path d="M2.5 20c.8-3.6 3.4-5.5 6.5-5.5s5.7 1.9 6.5 5.5M16 7.5h6M19 4.5v6" />
  </Icon>
);
const NewIcon = () => <Icon d="M12 5v14M5 12h14" />;
const LebIcon = () => (
  <Icon>
    <Rect x={2.5} y={6} width={19} height={12} rx={2} />
    <Path d="M7 6v12M17 6v12" />
  </Icon>
);
const BtIcon = () => (
  <Icon>
    <Rect x={6} y={2.5} width={12} height={19} rx={2} />
    <Circle cx={12} cy={8} r={1.6} />
    <Circle cx={12} cy={15} r={1.6} />
  </Icon>
);

/** Screen frame for one step: back button, optional step bar, title, sub, body, bottom action. */
function Step({
  onBack,
  step,
  title,
  sub,
  children,
  action,
  backLabel,
}: {
  onBack?: () => void;
  step?: number;
  title: string;
  sub?: string;
  children?: ReactNode;
  action?: ReactNode;
  backLabel: string;
}) {
  return (
    <Animated.View key={title} entering={FadeInDown.duration(250)} style={{ gap: 14 }}>
      {onBack ? (
        <View style={{ marginLeft: -4 }}>
          <BackButton label={backLabel} onPress={onBack} />
        </View>
      ) : (
        <View style={{ height: 40 }} />
      )}
      {step ? <StepBar step={step} total={3} /> : null}
      <View style={{ gap: 6, paddingTop: 4 }}>
        <Txt style={styles.title}>{title}</Txt>
        {sub ? <Txt style={styles.sub}>{sub}</Txt> : null}
      </View>
      {children}
      {action ? <View style={{ marginTop: 10 }}>{action}</View> : null}
    </Animated.View>
  );
}

function RuleRow({ title, sub, on, onToggle, last }: { title: string; sub: string; on: boolean; onToggle: () => void; last?: boolean }) {
  return (
    <Pressable
      onPress={onToggle}
      accessibilityRole="switch"
      accessibilityState={{ checked: on }}
      style={[styles.ruleRow, !last && { borderBottomWidth: 1, borderBottomColor: colors.line }]}
    >
      <View style={{ flex: 1, gap: 2 }}>
        <Txt style={{ fontFamily: fonts.bodySemi, fontSize: 16 }}>{title}</Txt>
        <Txt style={{ fontSize: 13, lineHeight: 18, color: colors.muted }}>{sub}</Txt>
      </View>
      <Toggle on={on} />
    </Pressable>
  );
}

export function CrewSetup({ onDone, initialView }: { onDone?: (crewId: string) => void; initialView?: "claim" }) {
  const { t } = useT();
  const { refreshMe } = useAuth();
  const { setCrewId, invalidate } = useCrew();
  const { requestTour } = useTour();
  const [view, setView] = useState<View_>(initialView ?? "choose");
  const [code, setCode] = useState("");
  const [found, setFound] = useState<{ code: string; crew: Preview } | null>(null);
  const [name, setName] = useState("");
  const [game, setGame] = useState<GameKind>("leberschuss");
  const [rules, setRules] = useState<Ruleset>(rulesFor("leberschuss"));
  const [made, setMade] = useState<{ crewId: string; code: string | null } | null>(null);
  const [claimCode, setClaimCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const codeInput = useRef<ComponentRef<typeof TextInput>>(null);

  const message = (e: unknown) => (e instanceof ApiError ? (e.status === 0 ? t.app.offline : e.message) : String(e));
  const go = (v: View_) => {
    setError(null);
    setView(v);
  };

  const preview = found && found.code === code ? found.crew : null;

  // Look up the crew behind a complete code.
  useEffect(() => {
    if (code.length < 6) return;
    let live = true;
    api<{ crew: Preview }>(`/crews/join?code=${encodeURIComponent(code)}`)
      .then((r) => live && setFound({ code, crew: r.crew }))
      .catch((e) => live && setError(e instanceof ApiError && e.status === 404 ? t.errors.crewCodeNoMatch : message(e)));
    return () => {
      live = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [code]);

  async function finish(crewId: string) {
    await refreshMe();
    setCrewId(crewId);
    invalidate();
    onDone?.(crewId);
    // First crew joined or started on this phone → the first-time tour (lib/tour.tsx).
    requestTour();
  }

  async function join() {
    setBusy(true);
    setError(null);
    try {
      const res = await api<{ crewId: string }>("/crews/join", { method: "POST", body: { code } });
      await finish(res.crewId);
    } catch (e) {
      setError(message(e));
    } finally {
      setBusy(false);
    }
  }

  async function create() {
    setBusy(true);
    setError(null);
    try {
      const { crewId } = await api<{ crewId: string }>("/crews", { method: "POST", body: { name: name.trim() } });
      await api(`/crews/${crewId}`, { method: "PATCH", body: { rules } });
      const detail = await api<{ crew: { inviteCode?: string } }>(`/crews/${crewId}`).catch(() => null);
      setMade({ crewId, code: detail?.crew.inviteCode ?? null });
      go("made");
    } catch (e) {
      setError(message(e));
    } finally {
      setBusy(false);
    }
  }

  async function claim() {
    setBusy(true);
    setError(null);
    try {
      await api("/claim", { method: "POST", body: { code: claimCode.trim().toUpperCase() } });
      await refreshMe();
      invalidate();
      setClaimCode("");
      go("choose");
    } catch (e) {
      setError(message(e));
    } finally {
      setBusy(false);
    }
  }

  function shareInvite() {
    if (!made?.code) return;
    const url = apiUrl(`/crews/join?code=${made.code}`);
    void Share.share({ message: `${format(t.manage.shareTitle, { crew: name.trim() })} — ${t.join.code}: ${made.code}\n${url}` });
  }

  function pickGame(g: GameKind) {
    setGame(g);
    setRules(rulesFor(g));
  }

  const err = error ? <Txt style={styles.error}>{error}</Txt> : null;
  const back = t.common.back;

  if (view === "choose")
    return (
      <Step backLabel={back} title={t.setup.title} sub={t.setup.sub}>
        <View style={{ gap: 12 }}>
          <ChoiceCard icon={<JoinIcon />} title={t.setup.joinTitle} sub={t.setup.joinSub} onPress={() => go("join")} />
          <ChoiceCard icon={<NewIcon />} title={t.setup.newTitle} sub={t.setup.newSub} onPress={() => go("name")} />
        </View>
        <Txt style={styles.hint}>{t.setup.linkHint}</Txt>
        <Button label={t.setup.claim} kind="ghost" onPress={() => go("claim")} />
      </Step>
    );

  if (view === "join")
    return (
      <Step
        backLabel={back}
        onBack={() => go("choose")}
        title={t.setup.joinTitle}
        sub={t.setup.codeSub}
        action={<Button label={preview ? format(t.setup.joinCrew, { crew: preview.name }) : t.join.cta} disabled={!preview} loading={busy} onPress={join} />}
      >
        <Pressable onPress={() => codeInput.current?.focus()} accessibilityLabel={t.join.code} style={{ flexDirection: "row", gap: 8 }}>
          {Array.from({ length: 6 }, (_, i) => (
            <View key={i} style={[styles.codeBox, i === code.length && { borderColor: colors.gold }]}>
              <Txt style={styles.codeChar}>{code[i] ?? ""}</Txt>
            </View>
          ))}
        </Pressable>
        <TextInput
          ref={codeInput}
          value={code}
          onChangeText={(v) => {
            setError(null);
            setCode(v.replace(/[^a-z0-9]/gi, "").toUpperCase().slice(0, 6));
          }}
          autoCapitalize="characters"
          autoCorrect={false}
          autoFocus
          maxLength={6}
          style={styles.hiddenInput}
        />
        {preview && (
          <Animated.View entering={FadeIn.duration(200)} style={{ gap: 8, marginTop: 6 }}>
            <Kicker>{t.setup.found}</Kicker>
            <View style={styles.found}>
              <View style={styles.crewAvatar}>
                <Txt style={styles.crewAvatarText}>{initials(preview.name)}</Txt>
              </View>
              <View style={{ flex: 1, gap: 2 }}>
                <Txt style={{ fontFamily: fonts.bodyBold, fontSize: 18 }}>{preview.name}</Txt>
                <Txt style={{ fontSize: 14, color: colors.muted }}>
                  {t.rules[preview.game]} · {format(t.setup.players, { n: preview.members })}
                </Txt>
              </View>
            </View>
          </Animated.View>
        )}
        {err}
      </Step>
    );

  if (view === "name")
    return (
      <Step
        backLabel={back}
        onBack={() => go("choose")}
        step={1}
        title={t.setup.nameTitle}
        sub={t.setup.nameSub}
        action={<Button label={t.setup.next} disabled={!name.trim()} onPress={() => go("game")} />}
      >
        <View style={{ flexDirection: "row", alignItems: "center", gap: 14 }}>
          <View style={[styles.crewAvatar, { width: 72, height: 72, borderRadius: 22 }]}>
            <Txt style={[styles.crewAvatarText, { fontSize: 30 }]}>{initials(name)}</Txt>
          </View>
          <Txt style={{ flex: 1, fontSize: 14, lineHeight: 20, color: colors.muted }}>{t.setup.nameHint}</Txt>
        </View>
        <View style={{ gap: 6 }}>
          <Kicker>{t.join.name}</Kicker>
          <TextInput
            value={name}
            onChangeText={setName}
            placeholder={t.join.namePh}
            placeholderTextColor={colors.dim}
            maxLength={40}
            autoFocus
            style={styles.input}
          />
        </View>
      </Step>
    );

  if (view === "game")
    return (
      <Step backLabel={back} onBack={() => go("name")} step={2} title={t.setup.gameTitle} sub={t.setup.gameSub} action={<Button label={t.setup.next} onPress={() => go("rules")} />}>
        <View style={{ gap: 12 }}>
          <ChoiceCard icon={<LebIcon />} title={t.rules.leberschuss} sub={t.setup.lebSub} selected={game === "leberschuss"} onPress={() => pickGame("leberschuss")} />
          <ChoiceCard icon={<BtIcon />} title={t.rules.beertoss} sub={t.setup.btSub} selected={game === "beertoss"} onPress={() => pickGame("beertoss")} />
        </View>
      </Step>
    );

  if (view === "rules") {
    const isLeb = game === "leberschuss";
    return (
      <Step
        backLabel={back}
        onBack={() => go("game")}
        step={3}
        title={t.setup.rulesTitle}
        sub={t.setup.rulesSub}
        action={<Button label={t.setup.create} loading={busy} onPress={create} />}
      >
        <View style={[styles.panel, { paddingHorizontal: 16 }]}>
          <RuleRow title={t.setup.joker} sub={t.setup.jokerSub} on={rules.jokers > 0} onToggle={() => setRules({ ...rules, jokers: rules.jokers > 0 ? 0 : 1 })} />
          {isLeb && (
            <RuleRow
              title={t.setup.adFundum}
              sub={t.setup.adFundumSub}
              on={rules.emptyRoundsForAll !== null}
              onToggle={() => setRules({ ...rules, emptyRoundsForAll: rules.emptyRoundsForAll === null ? 3 : null })}
            />
          )}
          {isLeb ? (
            <RuleRow title={t.setup.box} sub={t.setup.boxSub} on={rules.shootingBoxBonus} onToggle={() => setRules({ ...rules, shootingBoxBonus: !rules.shootingBoxBonus })} last />
          ) : (
            <RuleRow title={t.setup.flip} sub={t.setup.flipSub} on={rules.upsideDownDoubles} onToggle={() => setRules({ ...rules, upsideDownDoubles: !rules.upsideDownDoubles })} last />
          )}
        </View>
        {err}
      </Step>
    );
  }

  if (view === "made" && made)
    return (
      <Animated.View entering={FadeIn.duration(300)} style={{ gap: 12, alignItems: "center", paddingTop: 40 }}>
        <View style={[styles.crewAvatar, { width: 88, height: 88, borderRadius: 26 }]}>
          <Txt style={[styles.crewAvatarText, { fontSize: 36 }]}>{initials(name)}</Txt>
        </View>
        <Txt style={[styles.title, { textAlign: "center" }]}>{format(t.setup.readyTitle, { crew: name.trim() })}</Txt>
        <Txt style={[styles.sub, { textAlign: "center" }]}>{t.setup.readySub}</Txt>
        {made.code && (
          <View style={styles.codeCard}>
            <View style={{ flex: 1, gap: 2 }}>
              <Kicker>{t.setup.crewCode}</Kicker>
              <Txt style={{ fontFamily: fonts.display, fontSize: 30, letterSpacing: 3 }}>{made.code}</Txt>
            </View>
            <Button
              label={copied ? t.setup.copied : t.setup.copy}
              kind="outline"
              style={{ height: 40, paddingHorizontal: 14 }}
              onPress={() => {
                void Clipboard.setStringAsync(made.code ?? "");
                setCopied(true);
              }}
            />
          </View>
        )}
        <View style={{ alignSelf: "stretch", gap: 6, marginTop: 6 }}>
          {made.code && <Button label={t.setup.share} onPress={shareInvite} />}
          <Button label={t.setup.later} kind="ghost" onPress={() => void finish(made.crewId)} />
        </View>
      </Animated.View>
    );

  // claim
  return (
    <Step backLabel={back} onBack={() => go("choose")} title={t.claim.title} sub={t.claim.body}>
      <Card style={{ gap: 10 }}>
        <TextInput
          value={claimCode}
          onChangeText={(v) => setClaimCode(v.toUpperCase())}
          placeholder={t.claim.codePh}
          placeholderTextColor={creamA(0.3)}
          autoCapitalize="characters"
          autoCorrect={false}
          maxLength={6}
          style={[styles.input, styles.claimInput]}
        />
        <Button label={busy ? t.claim.claiming : t.claim.cta} disabled={claimCode.trim().length < 4} loading={busy} onPress={claim} />
      </Card>
      {err}
    </Step>
  );
}

const styles = StyleSheet.create({
  title: { fontFamily: fonts.display, fontSize: 32, lineHeight: 34, letterSpacing: 0.6, textTransform: "uppercase" },
  sub: { fontSize: 15, lineHeight: 22, color: colors.soft },
  hint: { textAlign: "center", fontSize: 14, color: colors.muted, marginTop: 18 },
  input: {
    height: 52,
    borderRadius: 14,
    backgroundColor: colors.raised,
    borderWidth: 1.5,
    borderColor: colors.gold,
    paddingHorizontal: 16,
    color: colors.cream,
    fontFamily: fonts.body,
    fontSize: 17,
  },
  claimInput: { height: 60, textAlign: "center", fontFamily: fonts.display, fontSize: 26, letterSpacing: 5 },
  codeBox: {
    flex: 1,
    height: 58,
    borderRadius: 14,
    borderWidth: 1.5,
    borderColor: colors.lineStrong,
    backgroundColor: colors.raised,
    alignItems: "center",
    justifyContent: "center",
  },
  codeChar: { fontFamily: fonts.display, fontSize: 30 },
  hiddenInput: { position: "absolute", opacity: 0, width: 1, height: 1 },
  found: { flexDirection: "row", alignItems: "center", gap: 14, padding: 16, borderRadius: 18, backgroundColor: colors.raised, borderWidth: 1, borderColor: colors.line },
  crewAvatar: { width: 56, height: 56, borderRadius: 17, backgroundColor: colors.chip, alignItems: "center", justifyContent: "center" },
  crewAvatarText: { fontFamily: fonts.display, fontSize: 24 },
  panel: { borderRadius: 18, backgroundColor: colors.raised, borderWidth: 1, borderColor: colors.line, paddingHorizontal: 16 },
  ruleRow: { flexDirection: "row", alignItems: "center", gap: 14, paddingVertical: 14, minHeight: 64 },
  codeCard: { alignSelf: "stretch", flexDirection: "row", alignItems: "center", padding: 16, borderRadius: 18, backgroundColor: colors.raised, borderWidth: 1, borderColor: colors.line, marginTop: 10 },
  error: { color: colors.redPale, textAlign: "center" },
});
