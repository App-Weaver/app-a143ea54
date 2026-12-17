import { NextResponse } from "next/server";
import { getServerSession } from "@/lib/auth/server";
import { joinRoom } from "@/lib/game-store";

export async function POST(
  request: Request,
  context: RouteContext<"/api/rooms/[code]/join">,
) {
  const { code } = await context.params;
  try {
    const body = (await request.json().catch(() => ({}))) as {
      name?: string;
      avatar?: string;
    };

    const session = await getServerSession();
    const fallbackName = session?.user?.name || session?.user?.email?.split("@")[0] || "Player";

    const result = await joinRoom({
      code,
      name: typeof body.name === "string" && body.name.trim() ? body.name : fallbackName,
      avatar: typeof body.avatar === "string" ? body.avatar : undefined,
      userId: session?.user?.id ?? null,
    });

    return NextResponse.json(result, { status: 201 });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Could not join room.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
