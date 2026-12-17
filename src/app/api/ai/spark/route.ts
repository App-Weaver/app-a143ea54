import { NextResponse } from "next/server";
import { runAppAi } from "@/lib/app-ai";
import { findMatchingRealTitle } from "@/lib/hallmark-data";

export async function POST(request: Request) {
  const body = (await request.json().catch(() => ({}))) as {
    seed?: string;
  };

  const seed = typeof body.seed === "string" ? body.seed.trim().slice(0, 120) : "";
  const input = seed
    ? `Turn this idea into one convincing fake Hallmark Christmas movie title: ${seed}`
    : "Invent one convincing, cozy, funny fake Hallmark Christmas movie title.";

  const result = await runAppAi({
    operation: "rewrite",
    input,
    instructions:
      "Return ONLY one original, made-up Hallmark Christmas movie title (3 to 8 words), plain text, no quotation marks, no explanation. Never return a real existing movie title.",
    maxOutputTokens: 32,
  });

  if (!result.ok) {
    return NextResponse.json(
      { ok: false, code: result.code, message: result.message },
      { status: result.status },
    );
  }

  const cleaned = result.output
    .split(/\r?\n/)[0]
    .replace(/^["'\u201C\u201D]+|["'\u201C\u201D]+$/g, "")
    .trim()
    .slice(0, 80);

  if (findMatchingRealTitle(cleaned)) {
    return NextResponse.json(
      {
        ok: false,
        code: "real_title",
        message: "AI suggested a real Hallmark movie—tap AI Spark again for a fresh fake title!",
      },
      { status: 422 },
    );
  }

  return NextResponse.json({ ok: true, title: cleaned });
}
