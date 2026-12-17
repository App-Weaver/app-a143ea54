"use client";

import { useEffect, useState, type FormEvent } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Film, Play, Sparkles, Trophy, Users } from "lucide-react";
import { AvatarBadge } from "@/components/avatar-badge";
import { HollyAccent } from "@/components/christmas-decor";
import { AVATAR_IDS, getRankProgress, type AvatarId } from "@/lib/hallmark-data";
import { sound } from "@/lib/sound";

const PLAYER_PREFS_KEY = "hallmark_hoax_prefs";
const LOCAL_META_KEY = "hallmark_hoax_meta";

type LocalMeta = {
  totalPoints: number;
  gamesPlayed: number;
  discoveredMovies: string[];
};

export function HomeClient({
  defaultName,
  signedIn,
  serverTotalPoints,
}: {
  defaultName: string;
  signedIn: boolean;
  serverTotalPoints: number;
}) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const prefillJoin = (searchParams.get("join") ?? "").toUpperCase().slice(0, 4);

  const [name, setName] = useState(defaultName);
  const [avatar, setAvatar] = useState<AvatarId>("star");
  const [roomCode, setRoomCode] = useState(prefillJoin);
  const [busy, setBusy] = useState<"quick" | "host" | "join" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [metaPoints, setMetaPoints] = useState(serverTotalPoints);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      try {
        const saved = window.localStorage.getItem(PLAYER_PREFS_KEY);
        if (saved) {
          const parsed = JSON.parse(saved) as { name?: string; avatar?: AvatarId };
          if (!defaultName && parsed.name) setName(parsed.name);
          if (parsed.avatar && (AVATAR_IDS as readonly string[]).includes(parsed.avatar)) {
            setAvatar(parsed.avatar);
          }
        }
        if (!signedIn) {
          const rawMeta = window.localStorage.getItem(LOCAL_META_KEY);
          if (rawMeta) {
            const parsed = JSON.parse(rawMeta) as LocalMeta;
            if (typeof parsed.totalPoints === "number") {
              setMetaPoints(parsed.totalPoints);
            }
          }
        }
      } catch {
        // Ignore storage parse errors
      }
    }, 0);
    return () => window.clearTimeout(timer);
  }, [defaultName, signedIn]);

  function persistPrefs(nextName: string, nextAvatar: AvatarId) {
    try {
      window.localStorage.setItem(
        PLAYER_PREFS_KEY,
        JSON.stringify({ name: nextName, avatar: nextAvatar }),
      );
    } catch {
      // Ignore
    }
  }

  function saveRoomSession(code: string, playerId: string) {
    try {
      window.localStorage.setItem(`hallmark_hoax_player_${code}`, playerId);
    } catch {
      // Ignore
    }
  }

  async function handleCreate(withBots: boolean) {
    setError(null);
    setBusy(withBots ? "quick" : "host");
    sound.lockIn();
    const finalName = name.trim() || "Snowy Guest";
    persistPrefs(finalName, avatar);

    try {
      const res = await fetch("/api/rooms", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          hostName: finalName,
          avatar,
          withBots,
        }),
      });
      const data = (await res.json()) as { code?: string; playerId?: string; error?: string };
      if (!res.ok || !data.code || !data.playerId) {
        setError(data.error || "Could not create room.");
        setBusy(null);
        return;
      }
      saveRoomSession(data.code, data.playerId);
      router.push(`/room/${data.code}`);
    } catch {
      setError("Network error while starting room.");
      setBusy(null);
    }
  }

  async function handleJoin(event: FormEvent) {
    event.preventDefault();
    const cleanedCode = roomCode.trim().toUpperCase();
    if (cleanedCode.length !== 4) {
      setError("Enter a 4-letter room code.");
      return;
    }

    setError(null);
    setBusy("join");
    sound.lockIn();
    const finalName = name.trim() || "Snowy Guest";
    persistPrefs(finalName, avatar);

    try {
      const res = await fetch(`/api/rooms/${cleanedCode}/join`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: finalName, avatar }),
      });
      const data = (await res.json()) as { code?: string; playerId?: string; error?: string };
      if (!res.ok || !data.code || !data.playerId) {
        setError(data.error || "Could not join room.");
        setBusy(null);
        return;
      }
      saveRoomSession(data.code, data.playerId);
      router.push(`/room/${data.code}`);
    } catch {
      setError("Network error while joining room.");
      setBusy(null);
    }
  }

  const rank = getRankProgress(metaPoints);

  return (
    <main className="mx-auto flex w-full max-w-lg flex-1 flex-col justify-between px-4 pt-5 pb-6 sm:pt-8">
      {/* Upper Showcase / North Pole Marquee */}
      <section className="animate-spring-pop flex flex-col items-center text-center">
        {/* Swaying Christmas Ornaments */}
        <div aria-hidden="true" className="mb-1 flex items-start justify-center gap-5">
          <div className="animate-ornament-sway flex flex-col items-center">
            <span className="h-3 w-0.5 bg-[#E6B85C]/70" />
            <span className="h-5 w-5 rounded-full border border-[#FFD166]/80 bg-gradient-to-br from-[#EF4444] to-[#991B1B] shadow-md shadow-red-900/50" />
          </div>
          <div className="animate-ornament-sway flex flex-col items-center" style={{ animationDelay: "0.6s" }}>
            <span className="h-4 w-0.5 bg-[#E6B85C]/80" />
            <span className="flex h-6 w-6 items-center justify-center rounded-full border border-[#FFF3C4] bg-gradient-to-br from-[#FDE047] to-[#CA8A04] text-[10px] font-black text-[#7C2D12] shadow-md shadow-amber-900/50">
              ★
            </span>
          </div>
          <div className="animate-ornament-sway flex flex-col items-center" style={{ animationDelay: "1.1s" }}>
            <span className="h-3 w-0.5 bg-[#E6B85C]/70" />
            <span className="h-5 w-5 rounded-full border border-[#86EFAC]/75 bg-gradient-to-br from-[#22C55E] to-[#14532D] shadow-md shadow-emerald-950/60" />
          </div>
        </div>

        <div className="mb-2.5 inline-flex items-center gap-1.5 rounded-full border border-[#E6B85C]/55 bg-gradient-to-r from-[#9E1B32]/55 via-[#B8223C]/45 to-[#9E1B32]/55 px-3.5 py-1 text-[11px] font-bold tracking-wider text-[#FFD166] uppercase shadow-sm">
          <HollyAccent className="h-4 w-7" />
          <Film className="h-3.5 w-3.5" />
          Countdown to Christmas Party
        </div>

        <h1 className="font-display text-4xl leading-[1.05] font-extrabold tracking-tight text-[#FDF8F0] drop-shadow-[0_3px_12px_rgba(0,0,0,0.5)] sm:text-5xl">
          Hallmark <span className="text-[#FFD166]">or</span> Hoax?
        </h1>

        <p className="mt-2 max-w-sm text-sm leading-relaxed text-[#FDF8F0]/80">
          Write a fake Christmas movie title. Spot the phony among 3 real Hallmark classics.
        </p>

        {/* Visual 3-step loop chips */}
        <div className="mt-3.5 grid w-full grid-cols-3 gap-2 text-left">
          <div className="snowcap-card rounded-2xl border border-[#E6B85C]/30 bg-[#143627]/85 p-2.5">
            <span className="font-mono text-[11px] font-bold text-[#FFD166]">01 · WRITE</span>
            <p className="mt-0.5 text-xs font-semibold text-[#FDF8F0]">Fake a title</p>
          </div>
          <div className="snowcap-card rounded-2xl border border-[#E6B85C]/30 bg-[#143627]/85 p-2.5">
            <span className="font-mono text-[11px] font-bold text-[#FFD166]">02 · VOTE</span>
            <p className="mt-0.5 text-xs font-semibold text-[#FDF8F0]">Spot the hoax</p>
          </div>
          <div className="snowcap-card rounded-2xl border border-[#E6B85C]/30 bg-[#143627]/85 p-2.5">
            <span className="font-mono text-[11px] font-bold text-[#FFD166]">03 · SCORE</span>
            <p className="mt-0.5 text-xs font-semibold text-[#FDF8F0]">Fool friends</p>
          </div>
        </div>

        {/* Meta Loop Rank Banner */}
        <div className="snowcap-card mt-3 flex w-full items-center justify-between gap-3 rounded-2xl border border-[#E6B85C]/35 bg-[#0F2B1E]/90 px-3.5 py-2.5">
          <div className="flex items-center gap-2.5">
            <span className="inline-flex h-8 w-8 items-center justify-center rounded-xl bg-[#9E1B32]/50 text-[#FFD166] ring-1 ring-[#E6B85C]/40">
              <Trophy className="h-4 w-4" />
            </span>
            <div className="text-left">
              <p className="text-xs font-bold text-[#FDF8F0]">{rank.current.title}</p>
              <p className="text-[11px] text-[#FDF8F0]/65">
                {rank.next
                  ? `${rank.pointsToNext} pts to ${rank.next.title}`
                  : "Max Producer Rank unlocked!"}
              </p>
            </div>
          </div>
          <div className="w-20">
            <div className="h-2.5 overflow-hidden rounded-full bg-white/10">
              <div
                className="candy-cane-bar h-full rounded-full transition-all duration-500"
                style={{ width: `${Math.max(12, rank.pct)}%` }}
              />
            </div>
          </div>
        </div>
      </section>

      {/* Bottom Thumb Zone Controls */}
      <section
        className="animate-spring-pop snowcap-card mt-4 overflow-hidden rounded-3xl border border-[#E6B85C]/45 bg-[#133022]/95 shadow-2xl backdrop-blur-md"
        style={{ animationDelay: "70ms" }}
      >
        <div className="candy-cane-trim h-2 w-full" aria-hidden="true" />
        <div className="p-4">
        {/* Name + Avatar */}
        <div className="flex items-center gap-2.5">
          <AvatarBadge avatar={avatar} size="lg" />
          <div className="flex-1">
            <label htmlFor="player-name" className="block text-[11px] font-semibold tracking-wide text-[#E6B85C] uppercase">
              Your Stage Name
            </label>
            <input
              id="player-name"
              type="text"
              maxLength={20}
              placeholder="e.g. Mariah, Clark, Elf..."
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="mt-0.5 h-11 w-full rounded-xl border border-white/15 bg-[#0A1E15] px-3 text-sm font-semibold text-[#FDF8F0] placeholder:text-white/35 focus:border-[#E6B85C] focus:ring-2 focus:ring-[#E6B85C]/25 focus:outline-none"
            />
          </div>
        </div>

        {/* Avatar Picker Row */}
        <div className="mt-3 flex items-center justify-between gap-1.5 overflow-x-auto pb-1">
          {AVATAR_IDS.map((id) => {
            const active = avatar === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => {
                  setAvatar(id);
                  sound.tap();
                }}
                aria-label={`Select ${id} avatar`}
                className={`btn-tactile flex h-11 w-11 shrink-0 items-center justify-center rounded-full border-2 transition ${
                  active
                    ? "scale-105 border-[#E6B85C] bg-[#E6B85C]/20 shadow-md"
                    : "border-transparent bg-white/5 opacity-75 hover:opacity-100"
                }`}
              >
                <AvatarBadge avatar={id} size="sm" />
              </button>
            );
          })}
        </div>

        {error && (
          <p
            role="alert"
            className="mt-3 rounded-xl border border-red-400/40 bg-red-950/60 px-3 py-2 text-xs font-medium text-red-200"
          >
            {error}
          </p>
        )}

        {/* Primary 1-tap Play Now button */}
        <button
          type="button"
          onClick={() => void handleCreate(true)}
          disabled={busy !== null}
          className="btn-tactile mt-3.5 flex h-13 w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-[#9E1B32] via-[#B8223C] to-[#9E1B32] px-5 text-base font-bold text-[#FDF8F0] shadow-lg shadow-[#9E1B32]/35 ring-1 ring-[#E6B85C]/45 hover:brightness-110 disabled:opacity-60"
        >
          <Play className="h-5 w-5 fill-current text-[#E6B85C]" />
          {busy === "quick" ? "Setting the Snow Machine…" : "Quick Play Now"}
          <span className="rounded-full bg-black/25 px-2 py-0.5 text-[11px] font-semibold text-[#E6B85C]">
            1-Tap + Bots
          </span>
        </button>

        {/* Host Party Room + Join Code */}
        <div className="mt-2.5 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
          <button
            type="button"
            onClick={() => void handleCreate(false)}
            disabled={busy !== null}
            className="btn-tactile flex h-12 items-center justify-center gap-2 rounded-2xl border border-[#E6B85C]/40 bg-[#1B4633] px-4 text-sm font-bold text-[#FDF8F0] hover:bg-[#22563F] disabled:opacity-60"
          >
            <Users className="h-4 w-4 text-[#E6B85C]" />
            {busy === "host" ? "Opening Room…" : "Host Party Room"}
          </button>

          <form onSubmit={(e) => void handleJoin(e)} className="flex gap-1.5">
            <input
              aria-label="4-letter room code"
              type="text"
              maxLength={4}
              placeholder="CODE"
              value={roomCode}
              onChange={(e) => setRoomCode(e.target.value.toUpperCase().replace(/[^A-Z]/g, ""))}
              className="h-12 w-full min-w-0 rounded-2xl border border-white/15 bg-[#0A1E15] px-3 text-center font-mono text-base font-bold tracking-[0.22em] text-[#E6B85C] uppercase placeholder:tracking-normal placeholder:text-white/30 focus:border-[#E6B85C] focus:ring-2 focus:ring-[#E6B85C]/25 focus:outline-none"
            />
            <button
              type="submit"
              disabled={busy !== null || roomCode.trim().length < 4}
              className="btn-tactile inline-flex h-12 shrink-0 items-center justify-center gap-1 rounded-2xl bg-[#E6B85C] px-4 text-sm font-extrabold text-[#0D2218] hover:brightness-105 disabled:opacity-45"
            >
              <Sparkles className="h-4 w-4" />
              {busy === "join" ? "…" : "Join"}
            </button>
          </form>
        </div>
        </div>
      </section>
    </main>
  );
}
