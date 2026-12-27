import { NextResponse } from "next/server";
import {
  addBotToRoom,
  advanceFromReveal,
  endGame,
  getRoomState,
  removeBotFromRoom,
  startGame,
  submitAuthorGuess,
  submitFakeTitle,
  submitVote,
  updateRoomSettings,
} from "@/lib/game-store";

type ActionPayload =
  | { type: "add_bot"; playerId: string }
  | { type: "remove_bot"; playerId: string; botId: string }
  | { type: "settings"; playerId: string; writeSeconds?: number; voteSeconds?: number }
  | { type: "start"; playerId: string }
  | { type: "submit_title"; playerId: string; title: string }
  | { type: "vote"; playerId: string; optionId: string; doubleDown?: boolean }
  | { type: "guess_author"; playerId: string; guessedAuthorId: string | null }
  | { type: "advance"; playerId: string }
  | { type: "end_game"; playerId: string }
  | { type: "play_again"; playerId: string };

export async function POST(
  request: Request,
  context: RouteContext<"/api/rooms/[code]/action">,
) {
  const { code } = await context.params;
  try {
    const body = (await request.json()) as ActionPayload;
    if (!body || typeof body.type !== "string" || typeof body.playerId !== "string") {
      return NextResponse.json({ error: "Invalid action payload." }, { status: 400 });
    }

    switch (body.type) {
      case "add_bot":
        await addBotToRoom(code, body.playerId);
        break;
      case "remove_bot":
        await removeBotFromRoom(code, body.playerId, body.botId);
        break;
      case "settings":
        await updateRoomSettings(code, body.playerId, {
          writeSeconds: body.writeSeconds,
          voteSeconds: body.voteSeconds,
        });
        break;
      case "start":
      case "play_again":
        await startGame(code, body.playerId);
        break;
      case "submit_title":
        await submitFakeTitle(code, body.playerId, body.title);
        break;
      case "vote":
        await submitVote({
          code,
          playerId: body.playerId,
          optionId: body.optionId,
          doubleDown: body.doubleDown,
        });
        break;
      case "guess_author":
        await submitAuthorGuess({
          code,
          playerId: body.playerId,
          guessedAuthorId: body.guessedAuthorId ?? null,
        });
        break;
      case "advance":
        await advanceFromReveal(code);
        break;
      case "end_game":
        await endGame(code, body.playerId);
        break;
      default:
        return NextResponse.json({ error: "Unknown action." }, { status: 400 });
    }

    const state = await getRoomState(code, body.playerId);
    if (!state) {
      return NextResponse.json({ error: "Room not found." }, { status: 404 });
    }
    return NextResponse.json(state, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Action failed.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
