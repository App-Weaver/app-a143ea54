"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  Award,
  Bot,
  Check,
  Clock,
  Copy,
  Crown,
  Dices,
  Flame,
  OctagonX,
  Play,
  Plus,
  RotateCcw,
  Share2,
  Sparkles,
  Trash2,
  Trophy,
  Wand2,
  Zap,
} from "lucide-react";
import { AvatarBadge } from "@/components/avatar-badge";
import { HollyAccent } from "@/components/christmas-decor";
import { ConfettiBurst } from "@/components/confetti-burst";
import type { RoomStateView } from "@/lib/game-types";
import {
  AVATAR_IDS,
  TROPE_PROMPTS,
  findMatchingRealTitle,
  getRankProgress,
  type AvatarId,
} from "@/lib/hallmark-data";
import { sound } from "@/lib/sound";

const LOCAL_META_KEY = "hallmark_hoax_meta";

function updateLocalMeta(pointsEarned: number, discovered: string[]) {
  try {
    const raw = window.localStorage.getItem(LOCAL_META_KEY);
    const prev = raw
      ? (JSON.parse(raw) as { totalPoints?: number; gamesPlayed?: number; discoveredMovies?: string[] })
      : {};
    const nextTotal = (prev.totalPoints ?? 0) + pointsEarned;
    const nextGames = (prev.gamesPlayed ?? 0) + 1;
    const nextMovies = Array.from(new Set([...(prev.discoveredMovies ?? []), ...discovered]));
    window.localStorage.setItem(
      LOCAL_META_KEY,
      JSON.stringify({
        totalPoints: nextTotal,
        gamesPlayed: nextGames,
        discoveredMovies: nextMovies,
      }),
    );
    return { totalPoints: nextTotal, gamesPlayed: nextGames, discoveredCount: nextMovies.length };
  } catch {
    return { totalPoints: pointsEarned, gamesPlayed: 1, discoveredCount: discovered.length };
  }
}

export function RoomClient({
  code,
  defaultName,
}: {
  code: string;
  defaultName: string;
}) {
  const roomCode = code.toUpperCase();
  const storageKey = `hallmark_hoax_player_${roomCode}`;

  const [playerId, setPlayerId] = useState<string | null>(null);
  const [hydrated, setHydrated] = useState(false);
  const [state, setState] = useState<RoomStateView | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [actionBusy, setActionBusy] = useState(false);

  // Join gate state (for direct-link visitors)
  const [joinName, setJoinName] = useState(defaultName);
  const [joinAvatar, setJoinAvatar] = useState<AvatarId>("gift");

  // Writing state
  const [draftTitle, setDraftTitle] = useState("");
  const [tropeIndex, setTropeIndex] = useState(0);
  const [aiPending, setAiPending] = useState(false);
  const [aiMessage, setAiMessage] = useState<{ text: string; isAuth?: boolean } | null>(null);

  // Voting state
  const [doubleDownArmed, setDoubleDownArmed] = useState(false);

  // Timer sync state
  const [clockOffset, setClockOffset] = useState(0);
  const [nowMs, setNowMs] = useState(() => Date.now());
  const lastTickSecRef = useRef<number | null>(null);

  // Reveal animation state
  const [revealStage, setRevealStage] = useState<0 | 1>(0);
  const [stampedCount, setStampedCount] = useState(0);
  const [thumpOptionId, setThumpOptionId] = useState<string | null>(null);
  const [confettiTrigger, setConfettiTrigger] = useState(0);
  const [shakeActive, setShakeActive] = useState(false);
  const revealedRoundIdRef = useRef<string | null>(null);

  // Final results count-up animation
  const [tallyProgress, setTallyProgress] = useState(0);
  const talliedMatchRef = useRef<number>(0);
  const [metaSnapshot, setMetaSnapshot] = useState<{
    totalPoints: number;
    discoveredCount: number;
  } | null>(null);

  // Copy feedback & end game confirmation
  const [copiedType, setCopiedType] = useState<"code" | "link" | "results" | null>(null);
  const [confirmEndGame, setConfirmEndGame] = useState(false);

  useEffect(() => {
    let active = true;
    let resolvedPid: string | null = playerId;

    const load = async () => {
      if (!resolvedPid) {
        try {
          const saved = window.localStorage.getItem(storageKey);
          if (saved) {
            resolvedPid = saved;
            if (active) setPlayerId(saved);
          }
        } catch {
          // Ignore
        }
      }
      if (active) setHydrated(true);
      try {
        const query = resolvedPid ? `?playerId=${encodeURIComponent(resolvedPid)}` : "";
        const res = await fetch(`/api/rooms/${roomCode}${query}`, { cache: "no-store" });
        if (!active) return;
        if (!res.ok) {
          const err = (await res.json().catch(() => ({}))) as { error?: string };
          setLoadError(err.error || "Room not found.");
          return;
        }
        const data = (await res.json()) as RoomStateView;
        if (!active) return;
        setState(data);
        setLoadError(null);
        setClockOffset(data.serverTime - Date.now());
      } catch {
        // Keep polling silently on transient blips
      }
    };

    void load();
    const id = window.setInterval(() => {
      void load();
    }, 1000);
    return () => {
      active = false;
      window.clearInterval(id);
    };
  }, [roomCode, storageKey, playerId]);

  const fetchState = useCallback(
    async (pid: string | null) => {
      try {
        const query = pid ? `?playerId=${encodeURIComponent(pid)}` : "";
        const res = await fetch(`/api/rooms/${roomCode}${query}`, { cache: "no-store" });
        if (!res.ok) return;
        const data = (await res.json()) as RoomStateView;
        setState(data);
        setLoadError(null);
        setClockOffset(data.serverTime - Date.now());
      } catch {
        // Ignore
      }
    },
    [roomCode],
  );

  // Smooth countdown timer tick
  useEffect(() => {
    const id = window.setInterval(() => {
      setNowMs(Date.now());
    }, 100);
    return () => window.clearInterval(id);
  }, []);

  const remainingMs = useMemo(() => {
    if (!state?.phaseEndsAt) return 0;
    const syncedNow = nowMs + clockOffset;
    return Math.max(0, state.phaseEndsAt - syncedNow);
  }, [state?.phaseEndsAt, nowMs, clockOffset]);

  const remainingSec = Math.ceil(remainingMs / 1000);

  // Audio ticks on final 5 seconds of writing or voting
  useEffect(() => {
    if (!state || (state.phase !== "writing" && state.phase !== "voting")) {
      lastTickSecRef.current = null;
      return;
    }
    if (remainingSec > 0 && remainingSec <= 5 && lastTickSecRef.current !== remainingSec) {
      lastTickSecRef.current = remainingSec;
      sound.tick(remainingSec <= 3);
    }
  }, [state, remainingSec]);

  // Reset draft & voting toggles on phase/round changes
  useEffect(() => {
    const timer = window.setTimeout(() => {
      if (state?.phase === "writing") {
        if (!state.mySubmittedTitle) {
          setDraftTitle("");
        }
        setAiMessage(null);
      }
      if (state?.phase === "voting") {
        setDoubleDownArmed(false);
      }
    }, 0);
    return () => window.clearTimeout(timer);
  }, [state?.phase, state?.matchNumber, state?.currentRound?.roundId, state?.mySubmittedTitle]);

  // Keep latest state in a ref so animation effects only depend on stable phase/round IDs
  // and aren't cancelled by 1-second background polling.
  const stateRef = useRef<RoomStateView | null>(state);
  useEffect(() => {
    stateRef.current = state;
  }, [state]);

  const currentPhase = state?.phase ?? null;
  const currentRoundId = state?.currentRound?.roundId ?? null;
  const currentMatchNumber = state?.matchNumber ?? 0;
  const currentMeId = state?.me?.id ?? null;

  // Staged Reveal animation (sequentially stamp each player's name onto their voted option -> dramatic HOAX stamp)
  useEffect(() => {
    if (currentPhase !== "reveal" || !currentRoundId) {
      revealedRoundIdRef.current = null;
      return;
    }
    if (revealedRoundIdRef.current === currentRoundId) return;
    revealedRoundIdRef.current = currentRoundId;

    const latest = stateRef.current;
    const round = latest?.currentRound;
    const revealData = round?.reveal;
    if (!round || !revealData) return;

    const myDelta = revealData.deltas.find((d) => d.playerId === currentMeId)?.delta ?? 0;
    const goodOutcome = myDelta > 0 || (round.isCurrentUserAuthor && revealData.fooledCount > 0);

    // Flatten votes grouped by option so votes on the same option stamp consecutively
    // and escalate sound intensity as votes stack on that option.
    const stampQueue: { optionId: string; optionVoteNumber: number }[] = [];
    for (const opt of revealData.breakdown) {
      opt.voters.forEach((_, idx) => {
        stampQueue.push({ optionId: opt.optionId, optionVoteNumber: idx + 1 });
      });
    }

    const stepTimers: number[] = [];
    stepTimers.push(
      window.setTimeout(() => {
        setRevealStage(0);
        setStampedCount(0);
        setThumpOptionId(null);
        setShakeActive(false);
      }, 0),
    );

    const startDelayMs = 260;
    const stepIntervalMs = 340;
    stampQueue.forEach((item, index) => {
      const fireAt = startDelayMs + index * stepIntervalMs;
      stepTimers.push(
        window.setTimeout(() => {
          setStampedCount(index + 1);
          setThumpOptionId(item.optionId);
          sound.voteStamp(item.optionVoteNumber);
          const clearThump = window.setTimeout(() => {
            setThumpOptionId((prev) => (prev === item.optionId ? null : prev));
          }, 230);
          stepTimers.push(clearThump);
        }, fireAt),
      );
    });

    const hoaxDelayMs =
      stampQueue.length > 0
        ? startDelayMs + (stampQueue.length - 1) * stepIntervalMs + 620
        : 750;

    stepTimers.push(
      window.setTimeout(() => {
        setStampedCount(stampQueue.length);
        setRevealStage(1);
        setShakeActive(true);
        sound.revealImpact(goodOutcome);
        if (goodOutcome) {
          setConfettiTrigger((n) => n + 1);
        }
        const clearShake = window.setTimeout(() => setShakeActive(false), 320);
        stepTimers.push(clearShake);
      }, hoaxDelayMs),
    );

    return () => {
      stepTimers.forEach((t) => window.clearTimeout(t));
    };
  }, [currentPhase, currentRoundId, currentMeId]);

  // Staged Final Results count-up animation + Meta Loop update
  useEffect(() => {
    if (currentPhase !== "results" || !currentMatchNumber) return;
    if (talliedMatchRef.current === currentMatchNumber) return;
    const latest = stateRef.current;
    if (!latest?.results) return;
    talliedMatchRef.current = currentMatchNumber;

    const myScore = latest.me?.score ?? 0;
    const topScore = latest.results.rankings[0]?.score ?? 0;
    const endedWithoutScores = latest.endReason === "no_human_titles" || topScore === 0;

    if (endedWithoutScores) {
      const doneTimer = window.setTimeout(() => {
        setTallyProgress(1);
        setConfirmEndGame(false);
      }, 0);
      return () => {
        window.clearTimeout(doneTimer);
      };
    }

    const updatedMeta = updateLocalMeta(myScore, latest.discoveredMovies);

    const initTimer = window.setTimeout(() => {
      setMetaSnapshot({
        totalPoints: updatedMeta.totalPoints,
        discoveredCount: updatedMeta.discoveredCount,
      });
      setTallyProgress(0);
      setConfirmEndGame(false);
    }, 0);

    const duration = 1200;
    const start = performance.now();
    let lastSoundStep = -1;
    let rafId = 0;

    const animate = (now: number) => {
      const elapsed = now - start;
      const t = Math.min(1, elapsed / duration);
      // Cubic-out ease
      const eased = 1 - Math.pow(1 - t, 3);
      setTallyProgress(eased);

      const step = Math.floor(t * 7);
      if (step > lastSoundStep && t < 1) {
        lastSoundStep = step;
        sound.tallyStep(step);
      }

      if (t < 1) {
        rafId = requestAnimationFrame(animate);
      } else {
        sound.fanfare();
        setConfettiTrigger((n) => n + 1);
      }
    };

    rafId = requestAnimationFrame(animate);
    return () => {
      window.clearTimeout(initTimer);
      cancelAnimationFrame(rafId);
    };
  }, [currentPhase, currentMatchNumber]);

  async function sendAction(payload: Record<string, unknown>) {
    if (!playerId) return;
    setActionError(null);
    setActionBusy(true);
    try {
      const res = await fetch(`/api/rooms/${roomCode}/action`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...payload, playerId }),
      });
      const data = (await res.json()) as RoomStateView & { error?: string };
      if (!res.ok) {
        setActionError(data.error || "Could not complete action.");
      } else {
        setState(data);
        setClockOffset(data.serverTime - Date.now());
      }
    } catch {
      setActionError("Connection hiccup — please tap again.");
    } finally {
      setActionBusy(false);
    }
  }

  async function handleDirectJoin(event: FormEvent) {
    event.preventDefault();
    setActionError(null);
    setActionBusy(true);
    sound.lockIn();
    try {
      const res = await fetch(`/api/rooms/${roomCode}/join`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: joinName.trim() || "Holiday Guest", avatar: joinAvatar }),
      });
      const data = (await res.json()) as { playerId?: string; error?: string };
      if (!res.ok || !data.playerId) {
        setActionError(data.error || "Could not join room.");
        setActionBusy(false);
        return;
      }
      window.localStorage.setItem(storageKey, data.playerId);
      setPlayerId(data.playerId);
      await fetchState(data.playerId);
    } catch {
      setActionError("Network error while joining.");
    } finally {
      setActionBusy(false);
    }
  }

  async function handleAiSpark() {
    setAiPending(true);
    setAiMessage(null);
    sound.tap();
    try {
      const res = await fetch("/api/ai/spark", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ seed: draftTitle.trim() || TROPE_PROMPTS[tropeIndex] }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        title?: string;
        code?: string;
        message?: string;
      };
      if (data.ok && data.title) {
        setDraftTitle(data.title);
        sound.lockIn();
      } else {
        setAiMessage({
          text: data.message || "AI spark is unavailable right now.",
          isAuth: data.code === "unauthenticated",
        });
      }
    } catch {
      setAiMessage({ text: "Could not reach AI spark right now." });
    } finally {
      setAiPending(false);
    }
  }

  function copyText(text: string, type: "code" | "link" | "results") {
    void navigator.clipboard?.writeText(text).catch(() => {});
    setCopiedType(type);
    sound.tap();
    window.setTimeout(() => setCopiedType(null), 1800);
  }

  function buildShareableResults(): string {
    if (!state?.results) return "";
    const top = state.results.rankings[0];
    const myRank = state.results.rankings.find((r) => r.id === state.me?.id);
    const stars = myRank
      ? myRank.rank === 1
        ? "🏆🎄✨"
        : myRank.rank === 2
          ? "🥈🎄"
          : "🎬❄️"
      : "🎄";
    return [
      `Hallmark or Hoax? ${stars}`,
      `Winner: ${top?.name ?? "Unknown"} (${top?.score ?? 0} pts)`,
      myRank ? `My Finish: #${myRank.rank} · ${myRank.score} pts · Fooled ${myRank.playersFooled}` : "",
      `Play with us at ${window.location.origin}`,
    ]
      .filter(Boolean)
      .join("\n");
  }

  // ---------- Error / Loading states ----------

  if (loadError) {
    return (
      <main className="mx-auto flex w-full max-w-md flex-1 flex-col items-center justify-center px-4 text-center">
        <div className="animate-spring-pop w-full rounded-3xl border border-[#E6B85C]/30 bg-[#133022]/95 p-6 shadow-xl">
          <h1 className="font-display text-2xl font-bold text-[#FDF8F0]">Room Not Found</h1>
          <p className="mt-2 text-sm text-[#FDF8F0]/75">{loadError}</p>
          <Link
            href="/"
            className="btn-tactile mt-5 inline-flex h-12 w-full items-center justify-center rounded-2xl bg-[#9E1B32] font-bold text-[#FDF8F0]"
          >
            Back to Home
          </Link>
        </div>
      </main>
    );
  }

  if (!hydrated || !state) {
    return (
      <main className="mx-auto flex w-full max-w-md flex-1 items-center justify-center px-4">
        <div className="flex flex-col items-center gap-3 text-center">
          <div className="h-10 w-10 animate-spin rounded-full border-3 border-[#E6B85C]/30 border-t-[#E6B85C]" />
          <p className="text-sm font-medium text-[#FDF8F0]/75">Tuning into Room {roomCode}…</p>
        </div>
      </main>
    );
  }

  // ---------- Direct Link Join Gate ----------
  if (!state.me) {
    return (
      <main className="mx-auto flex w-full max-w-md flex-1 flex-col justify-end px-4 pb-6 pt-8">
        <div className="animate-spring-pop rounded-3xl border border-[#E6B85C]/35 bg-[#133022]/95 p-5 shadow-2xl">
          <span className="font-mono text-xs font-bold tracking-[0.2em] text-[#E6B85C] uppercase">
            Room {roomCode}
          </span>
          <h1 className="font-display mt-1 text-3xl font-bold text-[#FDF8F0]">Join the Party</h1>
          <p className="mt-1 text-sm text-[#FDF8F0]/75">
            {state.players.length} {state.players.length === 1 ? "player" : "players"} waiting inside.
          </p>

          <form onSubmit={(e) => void handleDirectJoin(e)} className="mt-4 space-y-3.5">
            <div className="flex items-center gap-2.5">
              <AvatarBadge avatar={joinAvatar} size="lg" />
              <input
                type="text"
                maxLength={20}
                required
                placeholder="Your display name"
                value={joinName}
                onChange={(e) => setJoinName(e.target.value)}
                className="h-12 flex-1 rounded-xl border border-white/15 bg-[#0A1E15] px-3 text-sm font-semibold text-[#FDF8F0] focus:border-[#E6B85C] focus:outline-none"
              />
            </div>

            <div className="flex items-center justify-between gap-1.5 overflow-x-auto pb-1">
              {AVATAR_IDS.map((id) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => {
                    setJoinAvatar(id);
                    sound.tap();
                  }}
                  className={`btn-tactile flex h-11 w-11 shrink-0 items-center justify-center rounded-full border-2 ${
                    joinAvatar === id ? "border-[#E6B85C] bg-[#E6B85C]/20" : "border-transparent bg-white/5 opacity-75"
                  }`}
                >
                  <AvatarBadge avatar={id} size="sm" />
                </button>
              ))}
            </div>

            {actionError && (
              <p role="alert" className="rounded-xl bg-red-950/70 px-3 py-2 text-xs text-red-200">
                {actionError}
              </p>
            )}

            <button
              type="submit"
              disabled={actionBusy}
              className="btn-tactile flex h-13 w-full items-center justify-center gap-2 rounded-2xl bg-[#9E1B32] text-base font-bold text-[#FDF8F0] ring-1 ring-[#E6B85C]/40 disabled:opacity-60"
            >
              <Play className="h-5 w-5 fill-current text-[#E6B85C]" />
              {actionBusy ? "Joining…" : `Join Room ${roomCode}`}
            </button>
          </form>
        </div>
      </main>
    );
  }

  const isHost = state.me.isHost;
  const canEndGame =
    isHost && (state.phase === "writing" || state.phase === "voting" || state.phase === "reveal");
  const matchedRealTitle = findMatchingRealTitle(draftTitle);

  // ---------- Phase Views ----------

  return (
    <main
      className={`mx-auto flex w-full max-w-xl flex-1 flex-col justify-between px-4 pt-3 pb-5 ${
        shakeActive ? "animate-micro-shake" : ""
      }`}
    >
      <ConfettiBurst trigger={confettiTrigger} />

      {/* Compact Room Status Bar */}
      <div className="mb-3 flex items-center justify-between gap-2 rounded-2xl border border-[#E6B85C]/20 bg-[#0A1E15]/80 px-3.5 py-2">
        <div className="flex items-center gap-2">
          <span className="font-mono text-xs font-bold tracking-[0.2em] text-[#E6B85C]">
            {state.code}
          </span>
          <span className="text-white/25">·</span>
          <span className="text-xs font-semibold text-[#FDF8F0]/80">
            {state.phase === "lobby"
              ? "Lobby"
              : state.phase === "writing"
                ? "Write a Fake Title"
                : state.phase === "voting"
                  ? `Title ${(state.currentRound?.turnIndex ?? 0) + 1} / ${state.currentRound?.totalTurns ?? 1}`
                  : state.phase === "reveal"
                    ? "The Reveal"
                    : "Final Tally"}
          </span>
        </div>

        <div className="flex items-center gap-2">
          <AvatarBadge avatar={state.me.avatar} size="sm" />
          <span className="font-mono text-xs font-bold text-[#E6B85C]">
            {state.me.score} pts
          </span>
          {canEndGame && (
            <button
              type="button"
              onClick={() => {
                sound.tap();
                setConfirmEndGame((prev) => !prev);
              }}
              className="btn-tactile ml-1 inline-flex h-8 items-center gap-1 rounded-xl border border-rose-400/35 bg-rose-950/60 px-2.5 text-[11px] font-bold text-rose-200 hover:bg-rose-900/70"
            >
              <OctagonX className="h-3.5 w-3.5" />
              End
            </button>
          )}
        </div>
      </div>

      {canEndGame && confirmEndGame && (
        <div className="animate-spring-pop mb-3 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-rose-400/45 bg-rose-950/85 px-3.5 py-2.5 shadow-lg">
          <span className="text-xs font-semibold text-rose-100">
            End this game early and show final standings?
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                sound.tap();
                setConfirmEndGame(false);
              }}
              className="btn-tactile h-9 rounded-xl border border-white/15 bg-white/10 px-3 text-xs font-semibold text-[#FDF8F0] hover:bg-white/15"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={actionBusy}
              onClick={() => {
                sound.tap();
                setConfirmEndGame(false);
                void sendAction({ type: "end_game" });
              }}
              className="btn-tactile h-9 rounded-xl bg-rose-600 px-3 text-xs font-bold text-white shadow hover:bg-rose-500 disabled:opacity-50"
            >
              {actionBusy ? "Ending…" : "End Game"}
            </button>
          </div>
        </div>
      )}

      {actionError && (
        <div
          role="alert"
          className="mb-3 rounded-2xl border border-red-400/40 bg-red-950/75 px-3.5 py-2.5 text-xs font-medium text-red-100"
        >
          {actionError}
        </div>
      )}

      {/* ==================== PHASE: LOBBY ==================== */}
      {state.phase === "lobby" && (
        <>
          <div className="animate-spring-pop space-y-3.5">
            {/* Room Code Share Card */}
            <div className="snowcap-card overflow-hidden rounded-3xl border border-[#E6B85C]/45 bg-gradient-to-b from-[#173A29] to-[#112A1E] text-center shadow-xl">
              <div className="candy-cane-trim h-2 w-full" aria-hidden="true" />
              <div className="p-5">
              <p className="inline-flex items-center justify-center gap-1.5 text-xs font-bold tracking-widest text-[#FFD166] uppercase">
                <HollyAccent className="h-4 w-7" />
                Join on any phone with code
                <HollyAccent className="h-4 w-7" />
              </p>
              <div className="mt-2.5 flex items-center justify-center gap-2">
                {state.code.split("").map((ch, i) => (
                  <span
                    key={i}
                    className="inline-flex h-14 w-12 items-center justify-center rounded-2xl border-2 border-[#E6B85C]/60 bg-gradient-to-b from-[#9E1B32]/85 to-[#6E1122] font-mono text-3xl font-extrabold text-[#FDF8F0] shadow-md"
                  >
                    {ch}
                  </span>
                ))}
              </div>

              <div className="mt-4 flex items-center justify-center gap-2">
                <button
                  type="button"
                  onClick={() => copyText(state.code, "code")}
                  className="btn-tactile inline-flex h-11 items-center gap-1.5 rounded-xl border border-white/15 bg-white/5 px-3.5 text-xs font-semibold text-[#FDF8F0] hover:bg-white/10"
                >
                  {copiedType === "code" ? <Check className="h-4 w-4 text-emerald-300" /> : <Copy className="h-4 w-4 text-[#E6B85C]" />}
                  {copiedType === "code" ? "Code Copied!" : "Copy Code"}
                </button>
                <button
                  type="button"
                  onClick={() => copyText(`${window.location.origin}/room/${state.code}`, "link")}
                  className="btn-tactile inline-flex h-11 items-center gap-1.5 rounded-xl border border-[#E6B85C]/40 bg-[#E6B85C]/15 px-3.5 text-xs font-semibold text-[#E6B85C] hover:bg-[#E6B85C]/25"
                >
                  {copiedType === "link" ? <Check className="h-4 w-4 text-emerald-300" /> : <Share2 className="h-4 w-4" />}
                  {copiedType === "link" ? "Link Copied!" : "Copy Invite Link"}
                </button>
              </div>
              </div>
            </div>

            {/* Players Roster */}
            <div className="rounded-3xl border border-white/10 bg-[#133022]/90 p-4">
              <div className="mb-3 flex items-center justify-between">
                <h2 className="text-sm font-bold text-[#FDF8F0]">
                  Cast List ({state.players.length}/8)
                </h2>
                {isHost && state.players.length < 8 && (
                  <button
                    type="button"
                    disabled={actionBusy}
                    onClick={() => {
                      sound.tap();
                      void sendAction({ type: "add_bot" });
                    }}
                    className="btn-tactile inline-flex h-10 items-center gap-1 rounded-xl border border-[#E6B85C]/35 bg-[#E6B85C]/10 px-3 text-xs font-bold text-[#E6B85C] hover:bg-[#E6B85C]/20"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Add Holiday Bot
                  </button>
                )}
              </div>

              <div className="grid grid-cols-2 gap-2">
                {state.players.map((p) => (
                  <div
                    key={p.id}
                    className="flex items-center justify-between gap-2 rounded-2xl border border-white/10 bg-[#0A1E15]/80 px-3 py-2"
                  >
                    <div className="flex min-w-0 items-center gap-2">
                      <AvatarBadge avatar={p.avatar} size="sm" />
                      <div className="min-w-0">
                        <p className="truncate text-xs font-bold text-[#FDF8F0]">
                          {p.name} {p.id === state.me?.id ? "(You)" : ""}
                        </p>
                        <p className="flex items-center gap-1 text-[10px] text-[#E6B85C]/80">
                          {p.isHost && <Crown className="h-3 w-3" />}
                          {p.isBot && <Bot className="h-3 w-3" />}
                          {p.isHost ? "Host" : p.isBot ? "Bot Guest" : "Player"}
                        </p>
                      </div>
                    </div>
                    {isHost && p.isBot && (
                      <button
                        type="button"
                        aria-label={`Remove ${p.name}`}
                        onClick={() => void sendAction({ type: "remove_bot", botId: p.id })}
                        className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-white/45 hover:bg-white/10 hover:text-red-300"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                ))}
              </div>

              {/* Timer settings for Host */}
              {isHost && (
                <div className="mt-3.5 flex flex-wrap items-center justify-between gap-2 border-t border-white/10 pt-3 text-xs">
                  <div className="flex items-center gap-1.5">
                    <span className="text-[#FDF8F0]/65">Write:</span>
                    {[45, 60, 90].map((sec) => (
                      <button
                        key={sec}
                        type="button"
                        onClick={() => {
                          sound.tap();
                          void sendAction({ type: "settings", writeSeconds: sec });
                        }}
                        className={`h-8 rounded-lg px-2.5 font-mono font-bold transition ${
                          state.writeSeconds === sec
                            ? "bg-[#E6B85C] text-[#0D2218]"
                            : "bg-white/5 text-[#FDF8F0]/70 hover:bg-white/10"
                        }`}
                      >
                        {sec}s
                      </button>
                    ))}
                  </div>
                  <div className="flex items-center gap-1.5">
                    <span className="text-[#FDF8F0]/65">Vote:</span>
                    {[20, 30, 45].map((sec) => (
                      <button
                        key={sec}
                        type="button"
                        onClick={() => {
                          sound.tap();
                          void sendAction({ type: "settings", voteSeconds: sec });
                        }}
                        className={`h-8 rounded-lg px-2.5 font-mono font-bold transition ${
                          state.voteSeconds === sec
                            ? "bg-[#E6B85C] text-[#0D2218]"
                            : "bg-white/5 text-[#FDF8F0]/70 hover:bg-white/10"
                        }`}
                      >
                        {sec}s
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Sticky Bottom Thumb Zone Start */}
          <div className="mt-4">
            {isHost ? (
              <div className="space-y-2">
                {state.players.length < 2 && (
                  <button
                    type="button"
                    disabled={actionBusy}
                    onClick={async () => {
                      sound.lockIn();
                      await sendAction({ type: "add_bot" });
                      await sendAction({ type: "add_bot" });
                      await sendAction({ type: "start" });
                    }}
                    className="btn-tactile flex h-13 w-full items-center justify-center gap-2 rounded-2xl bg-[#E6B85C] text-base font-extrabold text-[#0D2218] shadow-lg"
                  >
                    <Bot className="h-5 w-5" />
                    Add 2 Bots &amp; Start Now
                  </button>
                )}
                <button
                  type="button"
                  disabled={actionBusy || state.players.length < 2}
                  onClick={() => {
                    sound.lockIn();
                    void sendAction({ type: "start" });
                  }}
                  className="btn-tactile flex h-13 w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-[#9E1B32] via-[#B8223C] to-[#9E1B32] text-base font-bold text-[#FDF8F0] shadow-lg ring-1 ring-[#E6B85C]/45 disabled:opacity-45"
                >
                  <Play className="h-5 w-5 fill-current text-[#E6B85C]" />
                  {state.players.length < 2 ? "Waiting for 1 more player…" : "Start the Show!"}
                </button>
              </div>
            ) : (
              <div className="rounded-2xl border border-[#E6B85C]/25 bg-[#133022]/90 p-4 text-center text-sm font-medium text-[#FDF8F0]/80">
                Waiting for the host to start the movie night…
              </div>
            )}
          </div>
        </>
      )}

      {/* ==================== PHASE: WRITING ==================== */}
      {state.phase === "writing" && (
        <>
          <div className="animate-spring-pop space-y-4">
            {/* Timer Bar */}
            <div className="rounded-2xl border border-[#E6B85C]/25 bg-[#133022]/90 p-3.5">
              <div className="mb-2 flex items-center justify-between text-xs font-bold">
                <span className="flex items-center gap-1.5 text-[#E6B85C]">
                  <Clock className="h-4 w-4" />
                  Writing Time
                </span>
                <span
                  className={`font-mono text-base ${
                    remainingSec <= 10 ? "animate-urgency text-rose-300" : "text-[#FDF8F0]"
                  }`}
                >
                  {remainingSec}s
                </span>
              </div>
              <div className="h-3 overflow-hidden rounded-full border border-white/10 bg-[#0A1E15]">
                <div
                  className={`h-full rounded-full transition-all duration-150 ${
                    remainingSec <= 10
                      ? "candy-cane-bar shadow-[0_0_12px_rgba(239,68,68,0.65)]"
                      : "candy-cane-bar"
                  }`}
                  style={{
                    width: `${Math.min(100, (remainingMs / (state.writeSeconds * 1000)) * 100)}%`,
                  }}
                />
              </div>
            </div>

            <div className="text-center">
              <h1 className="font-display text-3xl font-extrabold text-[#FDF8F0]">
                Pitch a Fake Hallmark Movie
              </h1>
              <p className="mt-1 text-sm text-[#FDF8F0]/75">
                Make it sound so cozy and real that everyone else picks a real movie instead!
              </p>
            </div>

            {/* Inspiration Trope + AI Spark */}
            {!state.mySubmittedTitle && (
              <div className="rounded-2xl border border-white/10 bg-[#133022]/75 p-3">
                <div className="flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <span className="text-[10px] font-bold tracking-wider text-[#E6B85C] uppercase">
                      Trope Spark
                    </span>
                    <p className="truncate text-xs font-medium text-[#FDF8F0]/90">
                      {TROPE_PROMPTS[tropeIndex]}
                    </p>
                  </div>
                  <div className="flex shrink-0 gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        setTropeIndex((i) => (i + 1) % TROPE_PROMPTS.length);
                        sound.tap();
                      }}
                      title="Shuffle trope idea"
                      className="btn-tactile inline-flex h-10 w-10 items-center justify-center rounded-xl border border-white/15 bg-white/5 text-[#FDF8F0] hover:bg-white/10"
                    >
                      <Dices className="h-4 w-4 text-[#E6B85C]" />
                    </button>
                    <button
                      type="button"
                      disabled={aiPending}
                      onClick={() => void handleAiSpark()}
                      className="btn-tactile inline-flex h-10 items-center gap-1.5 rounded-xl border border-[#E6B85C]/40 bg-[#E6B85C]/15 px-3 text-xs font-bold text-[#E6B85C] hover:bg-[#E6B85C]/25 disabled:opacity-50"
                    >
                      <Wand2 className="h-3.5 w-3.5" />
                      {aiPending ? "Sparking…" : "AI Spark"}
                    </button>
                  </div>
                </div>
                {aiMessage && (
                  <p role="status" className="mt-2 text-xs text-amber-200/90">
                    {aiMessage.text}{" "}
                    {aiMessage.isAuth && (
                      <Link href={`/auth?redirect=/room/${state.code}`} className="underline">
                        Sign in
                      </Link>
                    )}
                  </p>
                )}
              </div>
            )}

            {/* Live Player Submission Status */}
            <div className="flex flex-wrap items-center justify-center gap-2">
              {state.players.map((p) => (
                <span
                  key={p.id}
                  className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-semibold transition ${
                    p.hasSubmitted
                      ? "border-emerald-400/50 bg-emerald-950/60 text-emerald-200"
                      : "border-white/10 bg-white/5 text-white/55"
                  }`}
                >
                  <AvatarBadge avatar={p.avatar} size="sm" className="h-5 w-5" />
                  {p.name}
                  {p.hasSubmitted && <Check className="h-3.5 w-3.5 text-emerald-300" />}
                </span>
              ))}
            </div>
          </div>

          {/* Bottom Thumb Zone Input */}
          <div className="mt-5">
            {state.mySubmittedTitle ? (
              <div className="animate-spring-pop rounded-3xl border border-emerald-400/40 bg-[#133022]/95 p-5 text-center shadow-xl">
                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/20 px-3 py-1 text-xs font-bold text-emerald-200">
                  <Check className="h-3.5 w-3.5" />
                  Locked In!
                </span>
                <p className="font-display mt-2.5 text-2xl font-bold text-[#FDF8F0]">
                  &ldquo;{state.mySubmittedTitle}&rdquo;
                </p>
                <p className="mt-1.5 text-xs text-[#FDF8F0]/65">
                  Waiting for everyone else ({state.players.filter((p) => p.hasSubmitted).length}/
                  {state.players.length} ready)…
                </p>
              </div>
            ) : (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (draftTitle.trim().length < 3 || matchedRealTitle) return;
                  sound.lockIn();
                  void sendAction({ type: "submit_title", title: draftTitle.trim() });
                }}
                className="rounded-3xl border border-[#E6B85C]/35 bg-[#133022]/95 p-4 shadow-2xl"
              >
                <label
                  htmlFor="fake-title-input"
                  className="mb-1.5 flex items-center justify-between text-xs font-bold text-[#E6B85C]"
                >
                  <span>YOUR FAKE MOVIE TITLE</span>
                  <span className="font-mono text-[11px] text-white/45">{draftTitle.length}/90</span>
                </label>
                <input
                  id="fake-title-input"
                  type="text"
                  maxLength={90}
                  required
                  autoFocus
                  placeholder="e.g. A Maple Syrup Prince for Christmas"
                  value={draftTitle}
                  onChange={(e) => setDraftTitle(e.target.value)}
                  className={`h-13 w-full rounded-2xl border bg-[#0A1E15] px-4 text-base font-semibold text-[#FDF8F0] placeholder:text-white/30 focus:ring-2 focus:outline-none ${
                    matchedRealTitle
                      ? "border-rose-400/75 focus:border-rose-400 focus:ring-rose-400/30"
                      : "border-white/20 focus:border-[#E6B85C] focus:ring-[#E6B85C]/30"
                  }`}
                />
                {matchedRealTitle && (
                  <p
                    role="alert"
                    className="mt-2 flex items-start gap-2 rounded-xl border border-rose-400/40 bg-rose-950/70 px-3 py-2 text-xs font-medium text-rose-100"
                  >
                    <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-rose-300" />
                    <span>
                      That&apos;s a real Hallmark movie (&ldquo;{matchedRealTitle.title}&rdquo;)! Make up a fake one instead.
                    </span>
                  </p>
                )}
                <button
                  type="submit"
                  disabled={actionBusy || draftTitle.trim().length < 3 || Boolean(matchedRealTitle)}
                  className="btn-tactile mt-3 flex h-13 w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-[#9E1B32] via-[#B8223C] to-[#9E1B32] text-base font-bold text-[#FDF8F0] shadow-lg ring-1 ring-[#E6B85C]/45 disabled:opacity-45"
                >
                  <Sparkles className="h-5 w-5 text-[#E6B85C]" />
                  {actionBusy ? "Locking In…" : "Lock In Fake Title"}
                </button>
              </form>
            )}
          </div>
        </>
      )}

      {/* ==================== PHASE: VOTING ==================== */}
      {state.phase === "voting" && state.currentRound && (
        <>
          <div className="animate-spring-pop space-y-3.5">
            {/* Timer Bar */}
            <div className="rounded-2xl border border-[#E6B85C]/25 bg-[#133022]/90 p-3.5">
              <div className="mb-2 flex items-center justify-between text-xs font-bold">
                <span className="text-[#E6B85C]">
                  Round {state.currentRound.turnIndex + 1} of {state.currentRound.totalTurns} ·{" "}
                  {state.currentRound.votesCastCount}/{state.currentRound.eligibleVoterCount} voted
                </span>
                <span
                  className={`font-mono text-base ${
                    remainingSec <= 8 ? "animate-urgency text-rose-300" : "text-[#FDF8F0]"
                  }`}
                >
                  {remainingSec}s
                </span>
              </div>
              <div className="h-3 overflow-hidden rounded-full border border-white/10 bg-[#0A1E15]">
                <div
                  className={`h-full rounded-full transition-all duration-150 ${
                    remainingSec <= 8
                      ? "candy-cane-bar shadow-[0_0_12px_rgba(239,68,68,0.65)]"
                      : "candy-cane-bar"
                  }`}
                  style={{
                    width: `${Math.min(100, (remainingMs / (state.voteSeconds * 1000)) * 100)}%`,
                  }}
                />
              </div>
            </div>

            {/* Prompt Header */}
            {state.currentRound.isCurrentUserAuthor ? (
              <div className="rounded-3xl border border-[#E6B85C]/50 bg-gradient-to-r from-[#9E1B32]/40 via-[#173A29] to-[#9E1B32]/40 p-4 text-center shadow-lg">
                <span className="inline-flex items-center gap-1 rounded-full bg-[#E6B85C] px-3 py-0.5 text-[11px] font-extrabold text-[#0D2218] uppercase">
                  You&apos;re the Author!
                </span>
                <h1 className="font-display mt-2 text-2xl font-extrabold text-[#FDF8F0]">
                  Sit Back &amp; Watch Them Guess
                </h1>
                <p className="mt-1 text-xs text-[#FDF8F0]/80">
                  You can&apos;t vote on your own hoax. You earn <strong>+50 pts</strong> for every player who picks a real movie!
                </p>
              </div>
            ) : state.currentRound.myVoteOptionId && !state.currentRound.myAuthorGuessDone ? (
              <div className="animate-spring-pop text-center">
                <span className="inline-flex items-center gap-1 rounded-full bg-[#E6B85C]/20 px-3 py-0.5 text-[11px] font-extrabold tracking-wider text-[#FFD166] uppercase ring-1 ring-[#E6B85C]/45">
                  <Sparkles className="h-3 w-3" />
                  Bonus +{state.currentRound.authorBonusPoints} pts
                </span>
                <h1 className="font-display mt-1.5 text-3xl font-extrabold text-[#FDF8F0]">
                  Who Wrote the <span className="text-[#E6B85C]">HOAX</span>?
                </h1>
                <p className="mt-1 text-xs text-[#FDF8F0]/75">
                  Guess which player made up the fake title for +{state.currentRound.authorBonusPoints} bonus points!
                </p>
              </div>
            ) : (
              <div className="text-center">
                <h1 className="font-display text-3xl font-extrabold text-[#FDF8F0]">
                  Which Title is the <span className="text-[#E6B85C]">HOAX</span>?
                </h1>
                <p className="mt-1 text-xs text-[#FDF8F0]/75">
                  3 are real Hallmark Christmas movies. 1 was written by a player!
                </p>
              </div>
            )}
          </div>

          {/* 4 Title Options OR Bonus Author Guess in Thumb Zone */}
          <div className="mt-4 space-y-2.5">
            {!state.currentRound.isCurrentUserAuthor &&
            state.currentRound.myVoteOptionId &&
            !state.currentRound.myAuthorGuessDone ? (
              <div className="animate-spring-pop snowcap-card space-y-3 rounded-3xl border border-[#E6B85C]/45 bg-[#133022]/95 p-4 shadow-2xl">
                {(() => {
                  const pickedOpt = state.currentRound?.options.find(
                    (o) => o.id === state.currentRound?.myVoteOptionId,
                  );
                  return pickedOpt ? (
                    <div className="flex items-center justify-between gap-2 rounded-2xl border border-emerald-400/35 bg-emerald-950/55 px-3 py-2 text-xs">
                      <span className="truncate font-semibold text-emerald-100">
                        <Check className="mr-1.5 inline h-3.5 w-3.5 text-emerald-300" />
                        Vote locked: &ldquo;{pickedOpt.title}&rdquo;
                      </span>
                      {state.currentRound?.myDoubleDown && (
                        <span className="shrink-0 rounded-full bg-[#E6B85C] px-2 py-0.5 text-[10px] font-extrabold text-[#0D2218]">
                          2×
                        </span>
                      )}
                    </div>
                  ) : null;
                })()}

                <div className="grid grid-cols-2 gap-2">
                  {state.players
                    .filter((p) => p.id !== state.me?.id)
                    .map((candidate) => (
                      <button
                        key={candidate.id}
                        type="button"
                        disabled={actionBusy}
                        onClick={() => {
                          sound.lockIn();
                          void sendAction({
                            type: "guess_author",
                            guessedAuthorId: candidate.id,
                          });
                        }}
                        className="btn-tactile flex min-h-[58px] items-center gap-2.5 rounded-2xl border border-white/15 bg-[#0A1E15]/90 px-3 py-2.5 text-left transition hover:border-[#E6B85C] hover:bg-[#19402D] disabled:opacity-50"
                      >
                        <AvatarBadge avatar={candidate.avatar} size="sm" />
                        <div className="min-w-0">
                          <p className="truncate text-sm font-bold text-[#FDF8F0]">
                            {candidate.name}
                          </p>
                          <p className="text-[10px] font-semibold text-[#E6B85C]/80">
                            {candidate.isBot ? "Holiday Bot" : "Player"}
                          </p>
                        </div>
                      </button>
                    ))}
                </div>

                <button
                  type="button"
                  disabled={actionBusy}
                  onClick={() => {
                    sound.tap();
                    void sendAction({
                      type: "guess_author",
                      guessedAuthorId: null,
                    });
                  }}
                  className="btn-tactile flex h-11 w-full items-center justify-center rounded-2xl border border-white/15 bg-white/5 text-xs font-bold text-[#FDF8F0]/75 hover:bg-white/10 disabled:opacity-50"
                >
                  Skip Bonus Guess →
                </button>
              </div>
            ) : (
              <>
                {/* Risk-reward Double Down toggle for eligible voters */}
                {!state.currentRound.isCurrentUserAuthor &&
                  !state.currentRound.myVoteOptionId &&
                  !state.me.doubleDownUsed && (
                    <button
                      type="button"
                      onClick={() => {
                        setDoubleDownArmed((v) => !v);
                        sound.tap();
                      }}
                      className={`btn-tactile flex h-11 w-full items-center justify-between rounded-2xl border px-3.5 text-xs font-bold transition ${
                        doubleDownArmed
                          ? "border-[#E6B85C] bg-[#E6B85C]/20 text-[#E6B85C] shadow-md"
                          : "border-white/15 bg-[#0A1E15]/80 text-[#FDF8F0]/75 hover:border-white/30"
                      }`}
                    >
                      <span className="flex items-center gap-1.5">
                        <Zap className={`h-4 w-4 ${doubleDownArmed ? "fill-current text-[#E6B85C]" : ""}`} />
                        Double Down (1× per game): +200 if right · -50 if fooled
                      </span>
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] uppercase ${
                          doubleDownArmed ? "bg-[#E6B85C] text-[#0D2218]" : "bg-white/10 text-white/60"
                        }`}
                      >
                        {doubleDownArmed ? "ARMED 2×" : "OFF"}
                      </span>
                    </button>
                  )}

                {state.currentRound.options.map((opt, idx) => {
                  const isSelected = state.currentRound?.myVoteOptionId === opt.id;
                  const isAuthorsOwn =
                    state.currentRound?.isCurrentUserAuthor &&
                    state.mySubmittedTitle?.toLowerCase() === opt.title.toLowerCase();
                  const disabled =
                    actionBusy ||
                    state.currentRound?.isCurrentUserAuthor ||
                    Boolean(state.currentRound?.myVoteOptionId);

                  return (
                    <button
                      key={opt.id}
                      type="button"
                      disabled={disabled}
                      onClick={() => {
                        sound.lockIn();
                        void sendAction({
                          type: "vote",
                          optionId: opt.id,
                          doubleDown: doubleDownArmed,
                        });
                      }}
                      className={`btn-tactile flex min-h-[62px] w-full items-center justify-between gap-3 rounded-2xl border px-4 py-3.5 text-left transition ${
                        isSelected
                          ? "border-[#E6B85C] bg-[#9E1B32] text-[#FDF8F0] shadow-lg ring-2 ring-[#E6B85C]/40"
                          : isAuthorsOwn
                            ? "border-[#E6B85C]/60 bg-[#1B4633]/85 text-[#FDF8F0]"
                            : "border-white/15 bg-[#133022]/95 text-[#FDF8F0] hover:border-[#E6B85C]/55 hover:bg-[#19402D]"
                      } ${disabled && !isSelected && !isAuthorsOwn ? "opacity-75" : ""}`}
                    >
                      <div className="flex items-center gap-3">
                        <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[#0A1E15]/80 font-mono text-xs font-bold text-[#E6B85C]">
                          {String.fromCharCode(65 + idx)}
                        </span>
                        <span className="font-display text-lg leading-snug font-bold">
                          {opt.title}
                        </span>
                      </div>
                      {isSelected && (
                        <span className="shrink-0 rounded-full bg-[#E6B85C] px-2.5 py-1 text-[11px] font-extrabold text-[#0D2218]">
                          {state.currentRound?.myDoubleDown ? "2× PICK" : "PICKED"}
                        </span>
                      )}
                      {isAuthorsOwn && (
                        <span className="shrink-0 rounded-full bg-[#E6B85C]/20 px-2.5 py-1 text-[11px] font-bold text-[#E6B85C]">
                          YOUR HOAX
                        </span>
                      )}
                    </button>
                  );
                })}

                {!state.currentRound.isCurrentUserAuthor &&
                  state.currentRound.myVoteOptionId &&
                  state.currentRound.myAuthorGuessDone && (
                    <div className="rounded-2xl border border-[#E6B85C]/30 bg-[#0A1E15]/80 px-3.5 py-2.5 text-center text-xs text-[#FDF8F0]/80">
                      {(() => {
                        const guessedPlayer = state.players.find(
                          (p) => p.id === state.currentRound?.myGuessedAuthorId,
                        );
                        return guessedPlayer ? (
                          <span>
                            Author guess locked: <strong className="text-[#FFD166]">{guessedPlayer.name}</strong> · Waiting for everyone else…
                          </span>
                        ) : (
                          <span>Vote locked! Waiting for everyone else…</span>
                        );
                      })()}
                    </div>
                  )}
              </>
            )}
          </div>
        </>
      )}

      {/* ==================== PHASE: REVEAL ==================== */}
      {state.phase === "reveal" && state.currentRound?.reveal && (
        <>
          <div
            onClick={() => {
              if (revealStage === 0) {
                const totalVotes = state.currentRound?.reveal?.breakdown.reduce(
                  (sum, o) => sum + o.voters.length,
                  0,
                ) ?? 0;
                setStampedCount(totalVotes);
                setRevealStage(1);
              }
            }}
            className="animate-spring-pop space-y-3"
          >
            {/* Outcome Headline */}
            {revealStage === 1 ? (
              (() => {
                const reveal = state.currentRound.reveal;
                const myVoteOpt = reveal.breakdown.find(
                  (b) => b.optionId === state.currentRound?.myVoteOptionId,
                );
                const myDelta =
                  reveal.deltas.find((d) => d.playerId === state.me?.id)?.delta ?? 0;

                if (state.currentRound.isCurrentUserAuthor) {
                  return (
                    <div className="animate-spring-pop rounded-3xl border border-[#E6B85C]/50 bg-[#173A29] p-4 text-center shadow-lg">
                      <p className="text-xs font-bold tracking-wider text-[#E6B85C] uppercase">
                        Your Fake Title Revealed
                      </p>
                      <h1 className="font-display mt-1 text-2xl font-extrabold text-[#FDF8F0]">
                        {reveal.fooledCount > 0
                          ? `You Fooled ${reveal.fooledCount} ${reveal.fooledCount === 1 ? "Player" : "Players"}! (+${reveal.fooledCount * 50} pts)`
                          : "Busted! Everyone spotted your hoax."}
                      </h1>
                    </div>
                  );
                }

                const gotItRight =
                  state.currentRound.myVoteOptionId === reveal.fakeOptionId;

                return (
                  <div
                    className={`animate-spring-pop rounded-3xl border p-4 text-center shadow-lg ${
                      gotItRight
                        ? "border-emerald-400/50 bg-emerald-950/70"
                        : "border-rose-400/45 bg-rose-950/65"
                    }`}
                  >
                    <h1 className="font-display text-2xl font-extrabold text-[#FDF8F0]">
                      {gotItRight
                        ? `Hoax Busted! +${myDelta} pts`
                        : myVoteOpt
                          ? `Fooled! "${myVoteOpt.title}" is Real (${myVoteOpt.year})`
                          : "Time Ran Out!"}
                    </h1>
                    <p className="mt-1 text-xs text-[#FDF8F0]/80">
                      {state.currentRound.authorName} wrote &ldquo;{reveal.fakeTitle}&rdquo;
                    </p>
                    {reveal.myAuthorGuessCorrect && (
                      <span className="mt-2 inline-flex items-center gap-1 rounded-full bg-[#E6B85C] px-3 py-0.5 text-[11px] font-extrabold text-[#0D2218] shadow">
                        <Sparkles className="h-3 w-3" />
                        Nailed the Author! +{state.currentRound.authorBonusPoints} Bonus pts
                      </span>
                    )}
                  </div>
                );
              })()
            ) : (
              <div className="rounded-3xl border border-[#E6B85C]/30 bg-[#133022]/90 p-4 text-center">
                <p className="font-display text-xl font-bold text-[#E6B85C]">
                  Counting the Votes…
                </p>
                <p className="mt-0.5 text-[11px] text-white/55">Tap anywhere to skip animation</p>
              </div>
            )}

            {/* Animated Vote Breakdown Bars & Sequential Stamped Player Names */}
            <div className="space-y-2.5">
              {(() => {
                let offset = 0;
                const maxVotes = Math.max(1, state.currentRound?.eligibleVoterCount ?? 1);
                return state.currentRound.reveal.breakdown.map((opt) => {
                  const optionStart = offset;
                  offset += opt.voters.length;
                  const visibleVoters =
                    revealStage === 1
                      ? opt.voters
                      : opt.voters.slice(0, Math.max(0, stampedCount - optionStart));
                  const visibleVoteCount = visibleVoters.length;
                  const fillPct = (visibleVoteCount / maxVotes) * 100;
                  const showFakeHighlight = revealStage === 1 && opt.isFake;
                  const isThumping = thumpOptionId === opt.optionId;

                  return (
                    <div
                      key={opt.optionId}
                      className={`relative overflow-hidden rounded-2xl border p-3.5 transition-all duration-300 ${
                        showFakeHighlight
                          ? "border-[#E6B85C] bg-[#9E1B32]/85 shadow-xl ring-2 ring-[#E6B85C]/50"
                          : isThumping
                            ? "animate-card-thump border-[#E6B85C]/65 bg-[#183D2B]/95 shadow-lg"
                            : "border-white/12 bg-[#133022]/90"
                      }`}
                    >
                      {/* Animated Vote Bar Fill */}
                      <div
                        className={`pointer-events-none absolute inset-y-0 left-0 transition-all duration-300 ease-out ${
                          showFakeHighlight ? "bg-[#E6B85C]/25" : "bg-[#E6B85C]/14"
                        }`}
                        style={{ width: `${fillPct}%` }}
                      />

                      <div className="relative flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="font-display text-base leading-snug font-bold text-[#FDF8F0]">
                            {opt.title}
                          </p>
                          {revealStage === 1 && (
                            <p className="mt-0.5 text-[11px] font-semibold">
                              {opt.isFake ? (
                                <span className="text-[#E6B85C]">
                                  Written by {state.currentRound?.authorName}
                                </span>
                              ) : (
                                <span className="text-emerald-200/80">
                                  Real Hallmark Movie · {opt.year}
                                </span>
                              )}
                            </p>
                          )}
                        </div>

                        <div className="flex shrink-0 items-center gap-1.5">
                          {showFakeHighlight && (
                            <span className="animate-stamp-slam rounded-lg border-2 border-[#E6B85C] bg-[#0D2218] px-2 py-0.5 font-mono text-xs font-black tracking-wider text-[#E6B85C]">
                              HOAX!
                            </span>
                          )}
                          <span className="rounded-full bg-[#0A1E15]/85 px-2.5 py-0.5 font-mono text-xs font-bold text-[#FDF8F0]">
                            {visibleVoteCount} {visibleVoteCount === 1 ? "vote" : "votes"}
                          </span>
                        </div>
                      </div>

                      {/* Sequentially Stamped Voter Name Badges */}
                      {visibleVoters.length > 0 && (
                        <div className="relative mt-2.5 flex flex-wrap gap-1.5">
                          {visibleVoters.map((v) => (
                            <span
                              key={v.id}
                              className="animate-vote-stamp inline-flex items-center gap-1.5 rounded-lg border border-[#E6B85C]/55 bg-[#0A1E15]/95 px-2.5 py-1 text-xs font-extrabold tracking-wide text-[#FDF8F0] shadow-md"
                            >
                              <AvatarBadge avatar={v.avatar} size="sm" className="h-4 w-4" />
                              {v.name}
                              {v.doubleDown && <Zap className="h-3 w-3 text-[#E6B85C]" />}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                  );
                });
              })()}
            </div>

            {/* Author Sleuths Bonus Callout */}
            {revealStage === 1 && state.currentRound.reveal.correctAuthorGuessers.length > 0 && (
              <div className="rounded-2xl border border-[#E6B85C]/35 bg-[#173A29]/85 p-3">
                <p className="mb-1.5 flex items-center gap-1.5 text-[11px] font-bold tracking-wider text-[#FFD166] uppercase">
                  <Sparkles className="h-3.5 w-3.5" />
                  Guessed the Author (+{state.currentRound.authorBonusPoints} pts)
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {state.currentRound.reveal.correctAuthorGuessers.map((g) => (
                    <span
                      key={g.id}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-[#E6B85C]/40 bg-[#0A1E15]/85 px-2.5 py-1 text-xs font-bold text-[#FDF8F0]"
                    >
                      <AvatarBadge avatar={g.avatar} size="sm" className="h-4 w-4" />
                      {g.name}
                    </span>
                  ))}
                </div>
              </div>
            )}

            {/* Score Deltas */}
            {revealStage === 1 && state.currentRound.reveal.deltas.length > 0 && (
              <div className="rounded-2xl border border-white/10 bg-[#0A1E15]/75 p-3">
                <p className="mb-2 text-[11px] font-bold tracking-wider text-[#E6B85C] uppercase">
                  Points Awarded
                </p>
                <div className="flex flex-wrap gap-2">
                  {state.currentRound.reveal.deltas.map((d) => (
                    <span
                      key={d.playerId}
                      className={`inline-flex items-center gap-1.5 rounded-xl px-2.5 py-1 text-xs font-bold ${
                        d.delta > 0
                          ? "bg-emerald-950/80 text-emerald-200 ring-1 ring-emerald-400/30"
                          : "bg-rose-950/80 text-rose-200 ring-1 ring-rose-400/30"
                      }`}
                    >
                      {d.name}: {d.delta > 0 ? `+${d.delta}` : d.delta} ({d.reason})
                    </span>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Bottom Thumb Zone Next Button */}
          <div className="mt-4">
            <button
              type="button"
              disabled={actionBusy}
              onClick={() => {
                sound.tap();
                void sendAction({ type: "advance" });
              }}
              className="btn-tactile flex h-13 w-full items-center justify-center gap-2 rounded-2xl bg-[#E6B85C] text-base font-extrabold text-[#0D2218] shadow-lg"
            >
              {state.currentRound.turnIndex + 1 >= state.currentRound.totalTurns
                ? "See Final Rankings →"
                : "Next Title →"}
              {remainingSec > 0 && (
                <span className="rounded-full bg-[#0D2218]/15 px-2 py-0.5 font-mono text-xs">
                  {remainingSec}s
                </span>
              )}
            </button>
          </div>
        </>
      )}

      {/* ==================== PHASE: RESULTS ==================== */}
      {state.phase === "results" && state.results && (
        <>
          <div
            onClick={() => {
              if (tallyProgress < 1) setTallyProgress(1);
            }}
            className="animate-spring-pop space-y-3.5"
          >
            {/* Winner Marquee */}
            <div className="snowcap-card overflow-hidden rounded-3xl border border-[#E6B85C]/60 bg-gradient-to-b from-[#9E1B32]/90 via-[#5E1422]/90 to-[#133022] text-center shadow-2xl">
              <div className="candy-cane-trim h-2 w-full" aria-hidden="true" />
              <div className="p-5">
              {state.endReason === "no_human_titles" ? (
                <>
                  <div className="mx-auto mb-2 inline-flex h-12 w-12 items-center justify-center rounded-full bg-amber-300/20 text-[#FFD166] ring-2 ring-[#FFD166]/45">
                    <Clock className="h-6 w-6" />
                  </div>
                  <p className="inline-flex items-center justify-center gap-1.5 text-xs font-bold tracking-widest text-[#FFD166] uppercase">
                    <HollyAccent className="h-4 w-7" />
                    Game Ended Automatically
                    <HollyAccent className="h-4 w-7" />
                  </p>
                  <h1 className="font-display mt-1 text-2xl font-extrabold text-[#FDF8F0]">
                    No Titles Submitted
                  </h1>
                  <p className="mx-auto mt-1.5 max-w-sm text-xs text-[#FDF8F0]/80">
                    No human players entered a fake movie title before the timer ran out. Tap Play Again whenever everyone is ready!
                  </p>
                </>
              ) : (
                <>
                  {state.endReason === "ended_by_host" && (
                    <span className="mb-2 inline-flex items-center gap-1 rounded-full border border-[#FFD166]/45 bg-[#0A1E15]/60 px-3 py-0.5 text-[11px] font-bold text-[#FFD166]">
                      <OctagonX className="h-3 w-3" />
                      Ended Early by Host
                    </span>
                  )}
                  <div className="mx-auto mb-2 inline-flex h-12 w-12 items-center justify-center rounded-full bg-[#FFD166] text-[#0D2218] shadow-lg ring-2 ring-[#FDF8F0]/60">
                    <Trophy className="h-6 w-6" />
                  </div>
                  <p className="inline-flex items-center justify-center gap-1.5 text-xs font-bold tracking-widest text-[#FFD166] uppercase">
                    <HollyAccent className="h-4 w-7" />
                    {(state.results.rankings[0]?.score ?? 0) > 0
                      ? "North Pole Champion"
                      : "Final Standings"}
                    <HollyAccent className="h-4 w-7" />
                  </p>
                  <h1 className="font-display mt-1 text-3xl font-extrabold text-[#FDF8F0]">
                    {(state.results.rankings[0]?.score ?? 0) > 0
                      ? state.results.rankings[0]?.name
                      : "Game Over"}
                  </h1>
                  {(state.results.rankings[0]?.score ?? 0) > 0 && (
                    <p className="mt-1 font-mono text-lg font-extrabold text-[#FFD166]">
                      {Math.round((state.results.rankings[0]?.score ?? 0) * tallyProgress)} pts
                    </p>
                  )}
                </>
              )}
              </div>
            </div>

            {/* Animated Leaderboard */}
            <div className="space-y-2">
              {state.results.rankings.map((p) => {
                const animatedScore = Math.round(p.score * tallyProgress);
                const maxScore = Math.max(100, state.results?.rankings[0]?.score ?? 100);
                const barW = Math.max(6, (animatedScore / maxScore) * 100);

                return (
                  <div
                    key={p.id}
                    className={`relative overflow-hidden rounded-2xl border p-3.5 ${
                      p.id === state.me?.id
                        ? "border-[#E6B85C]/70 bg-[#173A29]"
                        : "border-white/12 bg-[#133022]/90"
                    }`}
                  >
                    <div
                      className="pointer-events-none absolute inset-y-0 left-0 bg-[#E6B85C]/12 transition-all duration-100"
                      style={{ width: `${barW}%` }}
                    />
                    <div className="relative flex items-center justify-between gap-3">
                      <div className="flex min-w-0 items-center gap-2.5">
                        <span
                          className={`inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full font-mono text-sm font-black ${
                            p.rank === 1
                              ? "bg-[#E6B85C] text-[#0D2218]"
                              : p.rank === 2
                                ? "bg-slate-200 text-slate-900"
                                : p.rank === 3
                                  ? "bg-amber-700 text-amber-50"
                                  : "bg-white/10 text-white/75"
                          }`}
                        >
                          #{p.rank}
                        </span>
                        <AvatarBadge avatar={p.avatar} size="sm" />
                        <div className="min-w-0">
                          <p className="truncate text-sm font-bold text-[#FDF8F0]">
                            {p.name} {p.id === state.me?.id ? "(You)" : ""}
                          </p>
                          <p className="text-[11px] text-[#FDF8F0]/65">
                            Spotted {p.correctGuesses} · Fooled {p.playersFooled}
                          </p>
                        </div>
                      </div>
                      <span className="shrink-0 font-mono text-lg font-extrabold text-[#E6B85C]">
                        {animatedScore}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Superlative Awards */}
            {state.results.awards.length > 0 && (
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                {state.results.awards.map((award) => (
                  <div
                    key={award.title}
                    className="rounded-2xl border border-[#E6B85C]/25 bg-[#0A1E15]/80 p-3"
                  >
                    <p className="flex items-center gap-1.5 text-xs font-bold text-[#E6B85C]">
                      <Award className="h-4 w-4" />
                      {award.title}
                    </p>
                    <p className="mt-1 text-sm font-bold text-[#FDF8F0]">{award.playerName}</p>
                    <p className="text-[11px] text-[#FDF8F0]/65">{award.detail}</p>
                  </div>
                ))}
              </div>
            )}

            {/* Meta Loop Unfinished Momentum Card */}
            {metaSnapshot && (() => {
              const rank = getRankProgress(metaSnapshot.totalPoints);
              return (
                <div className="rounded-2xl border border-[#E6B85C]/30 bg-[#133022]/90 p-3.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="flex items-center gap-1.5 text-xs font-bold text-[#E6B85C]">
                      <Flame className="h-4 w-4" />
                      Next Unlock: {rank.next ? rank.next.title : "North Pole Executive"}
                    </span>
                    <span className="font-mono text-xs font-bold text-[#FDF8F0]">
                      {rank.pct}%
                    </span>
                  </div>
                  <div className="mt-2 h-2.5 overflow-hidden rounded-full bg-[#0A1E15]">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-[#E6B85C] to-[#F6D365] transition-all duration-700"
                      style={{ width: `${Math.max(8, rank.pct)}%` }}
                    />
                  </div>
                  <p className="mt-1.5 text-[11px] text-[#FDF8F0]/70">
                    {rank.next
                      ? `Just ${rank.pointsToNext} more pts to reach ${rank.next.title}! `
                      : "All Producer Ranks unlocked! "}
                    · {metaSnapshot.discoveredCount} real Hallmark movies discovered.
                  </p>
                </div>
              );
            })()}
          </div>

          {/* 1-Tap Instant Play Again + Share */}
          <div className="mt-4 flex gap-2.5">
            <button
              type="button"
              disabled={actionBusy}
              onClick={() => {
                sound.lockIn();
                void sendAction({ type: "play_again" });
              }}
              className="btn-tactile flex h-13 flex-1 items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-[#9E1B32] via-[#B8223C] to-[#9E1B32] text-base font-bold text-[#FDF8F0] shadow-lg ring-1 ring-[#E6B85C]/45"
            >
              <RotateCcw className="h-5 w-5 text-[#E6B85C]" />
              {actionBusy ? "Starting…" : "Play Again"}
            </button>
            <button
              type="button"
              onClick={() => copyText(buildShareableResults(), "results")}
              className="btn-tactile inline-flex h-13 items-center justify-center gap-1.5 rounded-2xl border border-[#E6B85C]/40 bg-[#173A29] px-4 text-sm font-bold text-[#E6B85C]"
            >
              {copiedType === "results" ? <Check className="h-4 w-4 text-emerald-300" /> : <Share2 className="h-4 w-4" />}
              {copiedType === "results" ? "Copied" : "Share"}
            </button>
          </div>
        </>
      )}
    </main>
  );
}
