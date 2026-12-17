import { NextResponse } from "next/server";
import { getServerSession } from "@/lib/auth/server";
import { createRoom } from "@/lib/game-store";

export async function POST(request: Request) {
  try {
    const body = (await request.json().catch(() => ({}))) as {
      hostName?: string;
      avatar?: string;
      withBots?: boolean;
      writeSeconds?: number;
      voteSeconds?: number;
    };

    const session = await getServerSession();
    const fallbackName = session?.user?.name || session?.user?.email?.split("@")[0] || "Host";

    const result = await createRoom({
      hostName: typeof body.hostName === "string" && body.hostName.trim() ? body.hostName : fallbackName,
      avatar: typeof body.avatar === "string" ? body.avatar : undefined,
      userId: session?.user?.id ?? null,
      withBots: Boolean(body.withBots),
      writeSeconds: typeof body.writeSeconds === "number" ? body.writeSeconds : undefined,
      voteSeconds: typeof body.voteSeconds === "number" ? body.voteSeconds : undefined,
    });

    return NextResponse.json(result, { status: 201 });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Could not create room.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
