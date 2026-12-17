import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowLeft, Film, Sparkles, Trophy } from "lucide-react";
import { TopBar } from "@/components/top-bar";
import { getServerSession } from "@/lib/auth/server";
import { getPlayerProfile } from "@/lib/game-store";
import { PRODUCER_RANKS, REAL_HALLMARK_MOVIES, getRankProgress } from "@/lib/hallmark-data";

export default async function ProfilePage() {
  const session = await getServerSession();
  if (!session) {
    redirect("/auth?redirect=/profile");
  }

  const profile = await getPlayerProfile(session.user.id);
  const rank = getRankProgress(profile.totalPoints);

  return (
    <div className="flex min-h-dvh flex-col">
      <TopBar />
      <main className="mx-auto w-full max-w-xl flex-1 space-y-4 px-4 py-6">
        <div className="flex items-center justify-between">
          <Link
            href="/"
            className="btn-tactile inline-flex h-10 items-center gap-1.5 rounded-full border border-white/15 bg-white/5 px-3.5 text-xs font-semibold text-[#FDF8F0] hover:bg-white/10"
          >
            <ArrowLeft className="h-4 w-4 text-[#E6B85C]" />
            Back to Lobby
          </Link>
          <span className="font-mono text-xs text-[#E6B85C]">
            {profile.totalPoints} lifetime pts
          </span>
        </div>

        {/* Producer Rank Card */}
        <section className="animate-spring-pop rounded-3xl border border-[#E6B85C]/40 bg-gradient-to-b from-[#173A29] to-[#112A1E] p-5 shadow-xl">
          <div className="flex items-center gap-3">
            <span className="inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-[#9E1B32] text-[#E6B85C] ring-1 ring-[#E6B85C]/45">
              <Trophy className="h-6 w-6" />
            </span>
            <div>
              <p className="text-xs font-bold tracking-wider text-[#E6B85C] uppercase">
                {session.user.name || session.user.email}
              </p>
              <h1 className="font-display text-2xl font-extrabold text-[#FDF8F0]">
                {rank.current.title}
              </h1>
              <p className="text-xs text-[#FDF8F0]/70">{rank.current.tagline}</p>
            </div>
          </div>

          <div className="mt-4">
            <div className="mb-1.5 flex items-center justify-between text-xs">
              <span className="text-[#FDF8F0]/75">
                {rank.next ? `Next: ${rank.next.title}` : "Top Rank Achieved"}
              </span>
              <span className="font-mono font-bold text-[#E6B85C]">{rank.pct}%</span>
            </div>
            <div className="h-2.5 overflow-hidden rounded-full bg-[#0A1E15]">
              <div
                className="h-full rounded-full bg-gradient-to-r from-[#E6B85C] to-[#F6D365]"
                style={{ width: `${Math.max(8, rank.pct)}%` }}
              />
            </div>
          </div>

          {/* Stats Grid */}
          <div className="mt-4 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
            <div className="rounded-2xl bg-[#0A1E15]/80 p-3 text-center">
              <p className="font-mono text-xl font-extrabold text-[#FDF8F0]">{profile.gamesPlayed}</p>
              <p className="text-[11px] text-[#FDF8F0]/65">Games</p>
            </div>
            <div className="rounded-2xl bg-[#0A1E15]/80 p-3 text-center">
              <p className="font-mono text-xl font-extrabold text-[#E6B85C]">{profile.gamesWon}</p>
              <p className="text-[11px] text-[#FDF8F0]/65">Wins</p>
            </div>
            <div className="rounded-2xl bg-[#0A1E15]/80 p-3 text-center">
              <p className="font-mono text-xl font-extrabold text-emerald-300">
                {profile.correctGuesses}
              </p>
              <p className="text-[11px] text-[#FDF8F0]/65">Hoaxes Spotted</p>
            </div>
            <div className="rounded-2xl bg-[#0A1E15]/80 p-3 text-center">
              <p className="font-mono text-xl font-extrabold text-rose-300">
                {profile.playersFooled}
              </p>
              <p className="text-[11px] text-[#FDF8F0]/65">Players Fooled</p>
            </div>
          </div>

          {profile.bestHoaxTitle && (
            <div className="mt-3 rounded-2xl border border-[#E6B85C]/25 bg-[#0A1E15]/70 p-3">
              <p className="flex items-center gap-1.5 text-[11px] font-bold text-[#E6B85C] uppercase">
                <Sparkles className="h-3.5 w-3.5" />
                Hall of Fame Hoax
              </p>
              <p className="font-display mt-0.5 text-lg font-bold text-[#FDF8F0]">
                &ldquo;{profile.bestHoaxTitle}&rdquo;
              </p>
              <p className="text-xs text-[#FDF8F0]/65">
                Fooled {profile.bestHoaxFooled} {profile.bestHoaxFooled === 1 ? "player" : "players"} in one round
              </p>
            </div>
          )}
        </section>

        {/* Producer Rank Ladder */}
        <section className="rounded-3xl border border-white/10 bg-[#133022]/90 p-4">
          <h2 className="text-sm font-bold text-[#FDF8F0]">Producer Career Ladder</h2>
          <div className="mt-2.5 space-y-1.5">
            {PRODUCER_RANKS.map((tier) => {
              const unlocked = profile.totalPoints >= tier.minPoints;
              return (
                <div
                  key={tier.id}
                  className={`flex items-center justify-between rounded-xl px-3 py-2 text-xs ${
                    unlocked
                      ? "bg-[#E6B85C]/15 text-[#FDF8F0] ring-1 ring-[#E6B85C]/35"
                      : "bg-[#0A1E15]/60 text-white/45"
                  }`}
                >
                  <span className="font-bold">{tier.title}</span>
                  <span className="font-mono">{tier.minPoints} pts</span>
                </div>
              );
            })}
          </div>
        </section>

        {/* Real Hallmark Collection */}
        <section className="rounded-3xl border border-white/10 bg-[#133022]/90 p-4">
          <div className="flex items-center justify-between">
            <h2 className="flex items-center gap-1.5 text-sm font-bold text-[#FDF8F0]">
              <Film className="h-4 w-4 text-[#E6B85C]" />
              Real Hallmark Movies Discovered
            </h2>
            <span className="font-mono text-xs text-[#E6B85C]">
              {profile.discoveredMovies.length} / {REAL_HALLMARK_MOVIES.length}
            </span>
          </div>
          {profile.discoveredMovies.length === 0 ? (
            <p className="mt-2 text-xs text-[#FDF8F0]/65">
              Play a round to start collecting real Hallmark Christmas classics you&apos;ve encountered!
            </p>
          ) : (
            <div className="mt-2.5 flex flex-wrap gap-1.5">
              {profile.discoveredMovies.map((movie) => (
                <span
                  key={movie}
                  className="rounded-full border border-[#E6B85C]/25 bg-[#0A1E15]/80 px-2.5 py-1 text-xs text-[#FDF8F0]/90"
                >
                  {movie}
                </span>
              ))}
            </div>
          )}
        </section>
      </main>
    </div>
  );
}
