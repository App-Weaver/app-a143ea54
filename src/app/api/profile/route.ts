import { NextResponse } from "next/server";
import { getServerSession } from "@/lib/auth/server";
import { getPlayerProfile } from "@/lib/game-store";

export async function GET() {
  const session = await getServerSession();
  if (!session) {
    return NextResponse.json({ error: "Sign in to view your profile." }, { status: 401 });
  }
  const profile = await getPlayerProfile(session.user.id);
  return NextResponse.json(profile, { headers: { "Cache-Control": "no-store" } });
}
