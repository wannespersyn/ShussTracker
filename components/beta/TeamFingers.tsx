/**
 * Chwazi for teams: every player puts one finger anywhere on the screen and
 * gets a ring that follows their finger. Once exactly enough fingers hold
 * still, the rings beat twice and each one flips to a team colour (duos).
 * No names: the players remember their colour and set who's with who in the
 * log wizard afterwards. On a computer, clicks place (and remove) "fingers".
 */
"use client";

import { useEffect, useRef, useState, type PointerEvent } from "react";
import { useT } from "@/lib/i18n/client";
import { format } from "@/lib/i18n";
import { D } from "./Stage";
import st from "./stage.module.css";
import a from "./start.module.css";

const TEAM = ["#FFC23D", "#C8261A", "#4A6BFF", "#C6F04A"];
const WAIT = "#B8B8B4";
const HOLD_MS = 1200;
const BEAT_MS = 1600;

type Finger = { id: number; x: number; y: number };

export function TeamFingers({
  count,
  onClose,
  onDone,
  doneLabel,
}: Readonly<{
  /** Players in the game: Chwazi waits for exactly this many fingers. */
  count: number;
  onClose: () => void;
  onDone: () => void;
  doneLabel: string;
}>) {
  const { t } = useT();
  const S = t.beta.start;
  const [fingers, setFingers] = useState<Finger[]>([]);
  const [phase, setPhase] = useState<"wait" | "beat" | "done">("wait");
  /** finger id → team index, once drawn. */
  const [teamOf, setTeamOf] = useState<Record<number, number>>({});
  const live = useRef<Finger[]>([]);
  useEffect(() => {
    live.current = fingers;
  });
  const key = fingers.map((f) => f.id).join(",");
  const full = fingers.length === count;

  useEffect(() => {
    if (phase !== "wait" || !full) return;
    const id = setTimeout(() => setPhase("beat"), HOLD_MS);
    return () => clearTimeout(id);
  }, [phase, key, full]);

  useEffect(() => {
    if (phase !== "beat") return;
    const id = setTimeout(() => {
      const ids = live.current.map((f) => f.id).sort(() => Math.random() - 0.5);
      setTeamOf(Object.fromEntries(ids.map((fid, i) => [fid, Math.floor(i / 2)])));
      setPhase("done");
      navigator.vibrate?.(60);
    }, BEAT_MS);
    return () => clearTimeout(id);
  }, [phase]);

  function down(e: PointerEvent<HTMLDivElement>) {
    if (phase === "done") return;
    if ((e.target as HTMLElement).closest("button")) return;
    if (e.pointerType === "mouse") {
      const hit = fingers.find((f) => Math.hypot(f.x - e.clientX, f.y - e.clientY) < 48);
      if (hit) setFingers((fs) => fs.filter((f) => f.id !== hit.id));
      else if (fingers.length < count) setFingers((fs) => [...fs, { id: Date.now(), x: e.clientX, y: e.clientY }]);
    } else {
      if (fingers.length >= count) return;
      // Keep getting move events for this finger, wherever it slides.
      (e.currentTarget as Element).setPointerCapture?.(e.pointerId);
      setFingers((fs) => [...fs, { id: e.pointerId, x: e.clientX, y: e.clientY }]);
    }
    if (phase === "beat") setPhase("wait");
  }

  // The ring follows its finger from the moment it touches the screen.
  function move(e: PointerEvent<HTMLDivElement>) {
    if (e.pointerType === "mouse" || phase === "done") return;
    setFingers((fs) => fs.map((f) => (f.id === e.pointerId ? { ...f, x: e.clientX, y: e.clientY } : f)));
  }

  function up(e: PointerEvent<HTMLDivElement>) {
    if (e.pointerType === "mouse" || phase === "done") return;
    setFingers((fs) => fs.filter((f) => f.id !== e.pointerId));
    if (phase === "beat") setPhase("wait");
  }

  function reset() {
    setFingers([]);
    setTeamOf({});
    setPhase("wait");
  }

  const title = phase === "done" ? S.teamsAre.toUpperCase() : phase === "beat" ? S.choosing : full ? S.holdStill : S.fingerTeams;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={S.optFingerTeams}
      className={st.root}
      style={{ backgroundColor: "#0E0E0F", color: "#FFFFFF", touchAction: "none" }}
      onPointerDown={down}
      onPointerMove={move}
      onPointerUp={up}
      onPointerCancel={up}
      onContextMenu={(e) => e.preventDefault()}
    >
      <div style={{ position: "absolute", left: 20, right: 20, top: 44, textAlign: "center", pointerEvents: "none" }}>
        <div style={{ fontSize: 12, fontWeight: 800, letterSpacing: "0.16em", color: WAIT }}>CHWAZI · TEAMS</div>
        <div key={phase} className={a.chHint} style={{ ...D, marginTop: 6, fontSize: 34, color: phase === "wait" && !full ? "#FFFFFF" : "#FFC23D" }} aria-live="polite">
          {title}
        </div>
        <div style={{ marginTop: 8, fontSize: 14, color: "#9A9A96" }}>
          {phase === "done" ? S.fingerTeamsAfter : phase === "wait" ? format(S.fingerTeamsHint, { have: fingers.length, n: count }) : ""}
        </div>
      </div>

      {fingers.map((f) => {
        const team = teamOf[f.id];
        const c = phase === "done" && team !== undefined ? TEAM[team % TEAM.length] : WAIT;
        const cls = phase === "beat" ? a.chBeat : phase === "done" ? st.pop : undefined;
        return (
          <div key={f.id} className={a.chRing} style={{ left: f.x, top: f.y, pointerEvents: "none" }}>
            <div className={cls} style={{ position: "absolute", inset: 0 }}>
              {phase !== "done" && <div className={a.chRipple} style={{ position: "absolute", inset: 0, borderRadius: "50%", border: `4px solid ${c}` }} />}
              <div style={{ position: "absolute", inset: 0, borderRadius: "50%", border: `9px solid ${c}`, background: phase === "done" ? c : undefined, boxSizing: "border-box", transition: "background-color .2s, border-color .2s" }} />
            </div>
            {phase === "done" && team !== undefined && (
              <div style={{ position: "absolute", left: "50%", top: "100%", transform: "translate(-50%, 8px)", whiteSpace: "nowrap", fontSize: 12, fontWeight: 800, letterSpacing: "0.14em", color: c }}>
                TEAM {String.fromCharCode(65 + team)}
              </div>
            )}
          </div>
        );
      })}

      <button type="button" onClick={onClose} aria-label={S.close} style={{ position: "absolute", right: 10, top: 34, width: 44, height: 44, display: "flex", alignItems: "center", justifyContent: "center", color: "#FFFFFF", zIndex: 4 }}>
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true">
          <path d="M6 6l12 12M18 6L6 18" />
        </svg>
      </button>

      {phase === "done" && (
        <div className={a.chResult} style={{ position: "absolute", left: 20, right: 20, bottom: 32, display: "grid", gridTemplateColumns: "1fr 1.4fr", gap: 10, zIndex: 4, maxWidth: 480, margin: "0 auto" }}>
          <button type="button" onClick={reset} style={{ height: 54, borderRadius: 999, border: "2px solid #3A3A38", color: "#FFFFFF", fontWeight: 800, fontSize: 15 }}>
            {S.redo}
          </button>
          <button type="button" onClick={onDone} style={{ height: 54, borderRadius: 999, background: "#FFC23D", color: "#0E0E0F", fontWeight: 800, fontSize: 15 }}>
            {doneLabel}
          </button>
        </div>
      )}
    </div>
  );
}
