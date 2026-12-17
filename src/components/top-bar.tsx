import Link from "next/link";
import { Sparkles, Trophy, User } from "lucide-react";
import { ChristmasStringLights, HollyAccent } from "@/components/christmas-decor";
import { SignOutButton } from "@/components/sign-out-button";
import { SoundToggle } from "@/components/sound-toggle";
import { getServerSession } from "@/lib/auth/server";

export async function TopBar() {
  const session = await getServerSession();

  return (
    <header className="relative w-full border-b border-[#E6B85C]/25 bg-[#091810]/85 backdrop-blur-md">
      <div className="candy-cane-trim h-1.5 w-full" aria-hidden="true" />
      <div className="mx-auto flex max-w-2xl items-center justify-between gap-3 px-4 py-2">
        <Link
          href="/"
          className="inline-flex items-center gap-2 text-[#FDF8F0] transition hover:opacity-90"
        >
          <span className="inline-flex h-8 w-8 items-center justify-center rounded-xl bg-gradient-to-br from-[#C81E3A] to-[#8B1328] text-[#FFD166] shadow-md ring-1 ring-[#E6B85C]/60">
            <Sparkles className="h-4 w-4" />
          </span>
          <span className="font-display text-base font-bold tracking-tight sm:text-lg">
            Hallmark or Hoax?
          </span>
          <HollyAccent className="hidden sm:block" />
        </Link>

        <div className="flex items-center gap-2">
          <SoundToggle />
          {session ? (
            <>
              <Link
                href="/profile"
                className="btn-tactile inline-flex h-11 items-center gap-1.5 rounded-full border border-[#E6B85C]/40 bg-[#143627]/85 px-3.5 text-xs font-semibold text-[#FDF8F0] hover:border-[#E6B85C]/80"
              >
                <Trophy className="h-4 w-4 text-[#FFD166]" />
                <span className="max-w-[90px] truncate">
                  {session.user.name || session.user.email.split("@")[0]}
                </span>
              </Link>
              <SignOutButton className="btn-tactile inline-flex h-11 items-center rounded-full border border-white/15 px-3 text-xs font-medium text-[#FDF8F0]/80 hover:bg-white/10" />
            </>
          ) : (
            <Link
              href="/auth"
              className="btn-tactile inline-flex h-11 items-center gap-1.5 rounded-full border border-[#E6B85C]/45 bg-[#143627]/85 px-3.5 text-xs font-semibold text-[#FDF8F0] hover:border-[#E6B85C]/80"
            >
              <User className="h-4 w-4 text-[#FFD166]" />
              Sign in
            </Link>
          )}
        </div>
      </div>
      <div className="-mb-3">
        <ChristmasStringLights />
      </div>
    </header>
  );
}
