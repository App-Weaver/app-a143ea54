import { Suspense } from "react";
import { HomeClient } from "@/components/home-client";
import { TopBar } from "@/components/top-bar";
import { getServerSession } from "@/lib/auth/server";
import { getPlayerProfile } from "@/lib/game-store";

export default async function HomePage() {
  const session = await getServerSession();
  const profile = session ? await getPlayerProfile(session.user.id) : null;
  const defaultName = session?.user?.name || session?.user?.email?.split("@")[0] || "";

  return (
    <div className="flex min-h-dvh flex-col">
      <TopBar />
      <Suspense fallback={<div className="flex-1" />}>
        <HomeClient
          defaultName={defaultName}
          signedIn={Boolean(session)}
          serverTotalPoints={profile?.totalPoints ?? 0}
        />
      </Suspense>
    </div>
  );
}
