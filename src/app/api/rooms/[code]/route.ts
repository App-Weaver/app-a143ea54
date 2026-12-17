import { NextResponse } from "next/server";
import { getRoomState } from "@/lib/game-store";

export async function GET(
  request: Request,
  context: RouteContext<"/api/rooms/[code]">,
) {
  const { code } = await context.params;
  const url = new URL(request.url);
  const playerId = url.searchParams.get("playerId");

  try {
    const state = await getRoomState(code, playerId);
    if (!state) {
      return NextResponse.json({ error: "Room not found." }, { status: 404 });
    }
    return NextResponse.json(state, {
      headers: { "Cache-Control": "no-store" },
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Could not load room.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
