import { randomUUID } from "node:crypto";
import { getSql } from "./db";
import {
  AVATAR_IDS,
  BOT_FAKE_TITLES,
  BOT_PERSONAS,
  REAL_HALLMARK_MOVIES,
  findMatchingRealTitle,
  type AvatarId,
} from "./hallmark-data";
import type {
  CurrentRoundView,
  FinalAward,
  GameEndReason,
  GamePhase,
  OptionVoteBreakdown,
  PlayerProfileStats,
  PlayerView,
  RoomStateView,
  RoundScoreDelta,
  TitleOption,
} from "./game-types";

const ROOM_CODE_CHARS = "ABCDEFGHJKLMNPQRSTUVWXYZ";
const REVEAL_SECONDS = 15;
const CORRECT_VOTE_POINTS = 100;
const DOUBLE_DOWN_WIN_POINTS = 200;
const DOUBLE_DOWN_LOSS_PENALTY = -50;
const STREAK_BONUS_POINTS = 25;
const FOOLED_PLAYER_POINTS = 50;
const AUTHOR_GUESS_BONUS_POINTS = 50;

type RoomRow = {
  code: string;
  host_player_id: string;
  phase: GamePhase;
  end_reason: GameEndReason | null;
  match_number: number;
  current_turn_index: number;
  phase_ends_at: string | Date | null;
  write_seconds: number;
  vote_seconds: number;
  results_recorded_match: number;
};

type PlayerRow = {
  id: string;
  room_code: string;
  user_id: string | null;
  name: string;
  avatar: string;
  is_bot: boolean;
  score: number;
  streak: number;
  double_down_used: boolean;
  joined_at: string | Date;
};

type RoundRow = {
  id: string;
  room_code: string;
  match_number: number;
  author_player_id: string;
  fake_title: string;
  options: TitleOption[] | string;
  turn_order: number;
  scored: boolean;
};

type VoteRow = {
  id: string;
  round_id: string;
  room_code: string;
  voter_player_id: string;
  option_id: string;
  double_down: boolean;
  guessed_author_id: string | null;
  author_guess_done: boolean;
};

type MemoryStore = {
  rooms: Map<string, RoomRow>;
  players: Map<string, PlayerRow[]>;
  rounds: Map<string, RoundRow[]>;
  votes: Map<string, VoteRow[]>;
  profiles: Map<string, PlayerProfileStats>;
};

const globalForMemory = globalThis as typeof globalThis & {
  __hallmarkMemoryStore?: MemoryStore;
  __hallmarkSchemaReady?: boolean;
};

function getMemoryStore(): MemoryStore {
  if (!globalForMemory.__hallmarkMemoryStore) {
    globalForMemory.__hallmarkMemoryStore = {
      rooms: new Map(),
      players: new Map(),
      rounds: new Map(),
      votes: new Map(),
      profiles: new Map(),
    };
  }
  return globalForMemory.__hallmarkMemoryStore;
}

async function ensureSchema() {
  const sql = getSql();
  if (!sql || globalForMemory.__hallmarkSchemaReady) return;

  await sql`
    CREATE TABLE IF NOT EXISTS game_rooms (
      code TEXT PRIMARY KEY,
      host_player_id TEXT NOT NULL,
      phase TEXT NOT NULL DEFAULT 'lobby',
      match_number INTEGER NOT NULL DEFAULT 1,
      current_turn_index INTEGER NOT NULL DEFAULT 0,
      phase_ends_at TIMESTAMPTZ,
      write_seconds INTEGER NOT NULL DEFAULT 60,
      vote_seconds INTEGER NOT NULL DEFAULT 30,
      results_recorded_match INTEGER NOT NULL DEFAULT 0,
      end_reason TEXT,
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `;

  await sql`
    ALTER TABLE game_rooms
    ADD COLUMN IF NOT EXISTS end_reason TEXT
  `;

  await sql`
    CREATE TABLE IF NOT EXISTS game_players (
      id TEXT PRIMARY KEY,
      room_code TEXT NOT NULL REFERENCES game_rooms(code) ON DELETE CASCADE,
      user_id TEXT,
      name TEXT NOT NULL,
      avatar TEXT NOT NULL DEFAULT 'tree',
      is_bot BOOLEAN NOT NULL DEFAULT FALSE,
      score INTEGER NOT NULL DEFAULT 0,
      streak INTEGER NOT NULL DEFAULT 0,
      double_down_used BOOLEAN NOT NULL DEFAULT FALSE,
      joined_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `;

  await sql`
    CREATE TABLE IF NOT EXISTS game_rounds (
      id TEXT PRIMARY KEY,
      room_code TEXT NOT NULL REFERENCES game_rooms(code) ON DELETE CASCADE,
      match_number INTEGER NOT NULL DEFAULT 1,
      author_player_id TEXT NOT NULL,
      fake_title TEXT NOT NULL,
      options JSONB NOT NULL DEFAULT '[]'::jsonb,
      turn_order INTEGER NOT NULL DEFAULT 0,
      scored BOOLEAN NOT NULL DEFAULT FALSE,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      UNIQUE(room_code, match_number, author_player_id)
    )
  `;

  await sql`
    CREATE TABLE IF NOT EXISTS game_votes (
      id TEXT PRIMARY KEY,
      round_id TEXT NOT NULL REFERENCES game_rounds(id) ON DELETE CASCADE,
      room_code TEXT NOT NULL REFERENCES game_rooms(code) ON DELETE CASCADE,
      voter_player_id TEXT NOT NULL,
      option_id TEXT NOT NULL,
      double_down BOOLEAN NOT NULL DEFAULT FALSE,
      guessed_author_id TEXT,
      author_guess_done BOOLEAN NOT NULL DEFAULT FALSE,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      UNIQUE(round_id, voter_player_id)
    )
  `;

  await sql`
    ALTER TABLE game_votes
    ADD COLUMN IF NOT EXISTS guessed_author_id TEXT
  `;

  await sql`
    ALTER TABLE game_votes
    ADD COLUMN IF NOT EXISTS author_guess_done BOOLEAN NOT NULL DEFAULT FALSE
  `;

  await sql`
    CREATE TABLE IF NOT EXISTS player_profiles (
      user_id TEXT PRIMARY KEY,
      games_played INTEGER NOT NULL DEFAULT 0,
      games_won INTEGER NOT NULL DEFAULT 0,
      correct_guesses INTEGER NOT NULL DEFAULT 0,
      players_fooled INTEGER NOT NULL DEFAULT 0,
      total_points INTEGER NOT NULL DEFAULT 0,
      best_hoax_title TEXT,
      best_hoax_fooled INTEGER NOT NULL DEFAULT 0,
      discovered_movies JSONB NOT NULL DEFAULT '[]'::jsonb,
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `;

  globalForMemory.__hallmarkSchemaReady = true;
}

function generateRoomCode(): string {
  let code = "";
  for (let i = 0; i < 4; i++) {
    code += ROOM_CODE_CHARS[Math.floor(Math.random() * ROOM_CODE_CHARS.length)];
  }
  return code;
}

function sanitizeName(name: string): string {
  const cleaned = name.trim().replace(/\s+/g, " ").slice(0, 20);
  return cleaned || "Elf Guest";
}

function sanitizeAvatar(avatar?: string): AvatarId {
  if (avatar && (AVATAR_IDS as readonly string[]).includes(avatar)) {
    return avatar as AvatarId;
  }
  return AVATAR_IDS[Math.floor(Math.random() * AVATAR_IDS.length)];
}

function sanitizeTitle(title: string): string {
  return title.trim().replace(/\s+/g, " ").slice(0, 90);
}

function shuffle<T>(items: T[]): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function parseOptions(raw: TitleOption[] | string): TitleOption[] {
  if (typeof raw === "string") {
    try {
      return JSON.parse(raw) as TitleOption[];
    } catch {
      return [];
    }
  }
  return Array.isArray(raw) ? raw : [];
}

function toTimestamp(val: string | Date | null): number | null {
  if (!val) return null;
  const ms = val instanceof Date ? val.getTime() : Date.parse(val);
  return Number.isFinite(ms) ? ms : null;
}

function pickBotTitle(usedTitles: Set<string>): string {
  const available = BOT_FAKE_TITLES.filter((t) => !usedTitles.has(t.toLowerCase()));
  const pool = available.length > 0 ? available : BOT_FAKE_TITLES;
  const chosen = pool[Math.floor(Math.random() * pool.length)];
  usedTitles.add(chosen.toLowerCase());
  return chosen;
}

function buildOptionsForFakeTitle(fakeTitle: string, usedRealTitles: Set<string>): TitleOption[] {
  const realPool = REAL_HALLMARK_MOVIES.filter(
    (m) =>
      !usedRealTitles.has(m.title.toLowerCase()) &&
      m.title.toLowerCase() !== fakeTitle.toLowerCase(),
  );
  const source = realPool.length >= 3 ? realPool : REAL_HALLMARK_MOVIES;
  const selectedReal = shuffle(source).slice(0, 3);
  for (const m of selectedReal) {
    usedRealTitles.add(m.title.toLowerCase());
  }

  const options: TitleOption[] = [
    {
      id: `opt-${randomUUID().slice(0, 8)}`,
      title: fakeTitle,
      isFake: true,
    },
    ...selectedReal.map((m) => ({
      id: `opt-${randomUUID().slice(0, 8)}`,
      title: m.title,
      isFake: false,
      year: m.year,
    })),
  ];

  return shuffle(options);
}

// ---------- Low-level persistence wrappers (Postgres or Memory fallback) ----------

async function dbGetRoom(code: string): Promise<RoomRow | null> {
  const sql = getSql();
  const normalized = code.trim().toUpperCase();
  if (!sql) {
    return getMemoryStore().rooms.get(normalized) ?? null;
  }
  await ensureSchema();
  const rows = (await sql`
    SELECT code, host_player_id, phase, end_reason, match_number, current_turn_index,
           phase_ends_at, write_seconds, vote_seconds, results_recorded_match
    FROM game_rooms
    WHERE code = ${normalized}
    LIMIT 1
  `) as RoomRow[];
  return rows[0] ?? null;
}

async function dbGetPlayers(code: string): Promise<PlayerRow[]> {
  const sql = getSql();
  if (!sql) {
    return [...(getMemoryStore().players.get(code) ?? [])];
  }
  await ensureSchema();
  return (await sql`
    SELECT id, room_code, user_id, name, avatar, is_bot, score, streak, double_down_used, joined_at
    FROM game_players
    WHERE room_code = ${code}
    ORDER BY joined_at ASC, id ASC
  `) as PlayerRow[];
}

async function dbGetRounds(code: string, matchNumber: number): Promise<RoundRow[]> {
  const sql = getSql();
  if (!sql) {
    const all = getMemoryStore().rounds.get(code) ?? [];
    return all
      .filter((r) => r.match_number === matchNumber)
      .sort((a, b) => a.turn_order - b.turn_order);
  }
  await ensureSchema();
  return (await sql`
    SELECT id, room_code, match_number, author_player_id, fake_title, options, turn_order, scored
    FROM game_rounds
    WHERE room_code = ${code} AND match_number = ${matchNumber}
    ORDER BY turn_order ASC, created_at ASC
  `) as RoundRow[];
}

async function dbGetVotesForRound(roundId: string): Promise<VoteRow[]> {
  const sql = getSql();
  if (!sql) {
    return [...(getMemoryStore().votes.get(roundId) ?? [])];
  }
  await ensureSchema();
  return (await sql`
    SELECT id, round_id, room_code, voter_player_id, option_id, double_down,
           guessed_author_id, author_guess_done
    FROM game_votes
    WHERE round_id = ${roundId}
    ORDER BY created_at ASC
  `) as VoteRow[];
}

async function dbGetVotesForMatch(code: string, roundIds: string[]): Promise<VoteRow[]> {
  if (roundIds.length === 0) return [];
  const sql = getSql();
  if (!sql) {
    const all: VoteRow[] = [];
    for (const rid of roundIds) {
      all.push(...(getMemoryStore().votes.get(rid) ?? []));
    }
    return all;
  }
  await ensureSchema();
  return (await sql`
    SELECT id, round_id, room_code, voter_player_id, option_id, double_down,
           guessed_author_id, author_guess_done
    FROM game_votes
    WHERE room_code = ${code} AND round_id = ANY(${roundIds})
  `) as VoteRow[];
}

// ---------- Core Game Engine Operations ----------

export async function createRoom(params: {
  hostName: string;
  avatar?: string;
  userId?: string | null;
  withBots?: boolean;
  writeSeconds?: number;
  voteSeconds?: number;
}): Promise<{ code: string; playerId: string }> {
  const sql = getSql();
  const hostPlayerId = randomUUID();
  const writeSeconds = Math.min(120, Math.max(25, params.writeSeconds ?? 60));
  const voteSeconds = Math.min(90, Math.max(15, params.voteSeconds ?? 30));
  const hostName = sanitizeName(params.hostName);
  const avatar = sanitizeAvatar(params.avatar);

  let code = generateRoomCode();
  for (let attempt = 0; attempt < 12; attempt++) {
    const existing = await dbGetRoom(code);
    if (!existing) break;
    code = generateRoomCode();
  }

  if (!sql) {
    const store = getMemoryStore();
    store.rooms.set(code, {
      code,
      host_player_id: hostPlayerId,
      phase: "lobby",
      end_reason: null,
      match_number: 1,
      current_turn_index: 0,
      phase_ends_at: null,
      write_seconds: writeSeconds,
      vote_seconds: voteSeconds,
      results_recorded_match: 0,
    });
    store.players.set(code, [
      {
        id: hostPlayerId,
        room_code: code,
        user_id: params.userId ?? null,
        name: hostName,
        avatar,
        is_bot: false,
        score: 0,
        streak: 0,
        double_down_used: false,
        joined_at: new Date(),
      },
    ]);
    store.rounds.set(code, []);
  } else {
    await ensureSchema();
    await sql`
      INSERT INTO game_rooms (code, host_player_id, phase, match_number, current_turn_index, write_seconds, vote_seconds)
      VALUES (${code}, ${hostPlayerId}, 'lobby', 1, 0, ${writeSeconds}, ${voteSeconds})
    `;
    await sql`
      INSERT INTO game_players (id, room_code, user_id, name, avatar, is_bot)
      VALUES (${hostPlayerId}, ${code}, ${params.userId ?? null}, ${hostName}, ${avatar}, FALSE)
    `;
  }

  if (params.withBots) {
    for (let i = 0; i < 3; i++) {
      await addBotToRoom(code, hostPlayerId);
    }
    await startGame(code, hostPlayerId);
  }

  return { code, playerId: hostPlayerId };
}

export async function joinRoom(params: {
  code: string;
  name: string;
  avatar?: string;
  userId?: string | null;
}): Promise<{ code: string; playerId: string }> {
  const normalized = params.code.trim().toUpperCase();
  const room = await dbGetRoom(normalized);
  if (!room) {
    throw new Error("Room not found. Double-check the 4-letter code.");
  }
  if (room.phase !== "lobby") {
    throw new Error("That game is already in progress. Ask the host to start a new round!");
  }

  const players = await dbGetPlayers(normalized);
  if (players.length >= 10) {
    throw new Error("This room is full (max 10 players).");
  }

  const playerId = randomUUID();
  const name = sanitizeName(params.name);
  const avatar = sanitizeAvatar(params.avatar);
  const sql = getSql();

  if (!sql) {
    const store = getMemoryStore();
    const list = store.players.get(normalized) ?? [];
    list.push({
      id: playerId,
      room_code: normalized,
      user_id: params.userId ?? null,
      name,
      avatar,
      is_bot: false,
      score: 0,
      streak: 0,
      double_down_used: false,
      joined_at: new Date(),
    });
    store.players.set(normalized, list);
  } else {
    await ensureSchema();
    await sql`
      INSERT INTO game_players (id, room_code, user_id, name, avatar, is_bot)
      VALUES (${playerId}, ${normalized}, ${params.userId ?? null}, ${name}, ${avatar}, FALSE)
    `;
  }

  return { code: normalized, playerId };
}

export async function addBotToRoom(code: string, requesterId: string): Promise<void> {
  const normalized = code.trim().toUpperCase();
  const room = await dbGetRoom(normalized);
  if (!room) throw new Error("Room not found.");
  if (room.host_player_id !== requesterId) throw new Error("Only the host can add bot guests.");
  if (room.phase !== "lobby") throw new Error("Bots can only be added in the lobby.");

  const players = await dbGetPlayers(normalized);
  if (players.length >= 8) throw new Error("Room already has 8 players.");

  const existingNames = new Set(players.map((p) => p.name.toLowerCase()));
  const persona =
    BOT_PERSONAS.find((b) => !existingNames.has(b.name.toLowerCase())) ?? {
      name: `Elf ${players.length + 1}`,
      avatar: AVATAR_IDS[players.length % AVATAR_IDS.length],
    };

  const botId = randomUUID();
  const sql = getSql();
  if (!sql) {
    const store = getMemoryStore();
    const list = store.players.get(normalized) ?? [];
    list.push({
      id: botId,
      room_code: normalized,
      user_id: null,
      name: persona.name,
      avatar: persona.avatar,
      is_bot: true,
      score: 0,
      streak: 0,
      double_down_used: false,
      joined_at: new Date(),
    });
    store.players.set(normalized, list);
  } else {
    await ensureSchema();
    await sql`
      INSERT INTO game_players (id, room_code, user_id, name, avatar, is_bot)
      VALUES (${botId}, ${normalized}, NULL, ${persona.name}, ${persona.avatar}, TRUE)
    `;
  }
}

export async function removeBotFromRoom(code: string, requesterId: string, botId: string): Promise<void> {
  const normalized = code.trim().toUpperCase();
  const room = await dbGetRoom(normalized);
  if (!room) throw new Error("Room not found.");
  if (room.host_player_id !== requesterId) throw new Error("Only the host can remove bots.");
  if (room.phase !== "lobby") throw new Error("Cannot remove players mid-game.");

  const sql = getSql();
  if (!sql) {
    const store = getMemoryStore();
    const list = store.players.get(normalized) ?? [];
    store.players.set(
      normalized,
      list.filter((p) => !(p.id === botId && p.is_bot)),
    );
  } else {
    await ensureSchema();
    await sql`
      DELETE FROM game_players
      WHERE id = ${botId} AND room_code = ${normalized} AND is_bot = TRUE
    `;
  }
}

export async function updateRoomSettings(
  code: string,
  requesterId: string,
  settings: { writeSeconds?: number; voteSeconds?: number },
): Promise<void> {
  const normalized = code.trim().toUpperCase();
  const room = await dbGetRoom(normalized);
  if (!room) throw new Error("Room not found.");
  if (room.host_player_id !== requesterId) throw new Error("Only the host can change timers.");
  if (room.phase !== "lobby") return;

  const writeSeconds = settings.writeSeconds
    ? Math.min(120, Math.max(25, settings.writeSeconds))
    : room.write_seconds;
  const voteSeconds = settings.voteSeconds
    ? Math.min(90, Math.max(15, settings.voteSeconds))
    : room.vote_seconds;

  const sql = getSql();
  if (!sql) {
    room.write_seconds = writeSeconds;
    room.vote_seconds = voteSeconds;
  } else {
    await ensureSchema();
    await sql`
      UPDATE game_rooms
      SET write_seconds = ${writeSeconds}, vote_seconds = ${voteSeconds}, updated_at = NOW()
      WHERE code = ${normalized}
    `;
  }
}

async function seedBotSubmissions(code: string, matchNumber: number, players: PlayerRow[]) {
  const bots = players.filter((p) => p.is_bot);
  if (bots.length === 0) return;

  const existingRounds = await dbGetRounds(code, matchNumber);
  const submittedAuthors = new Set(existingRounds.map((r) => r.author_player_id));
  const usedTitles = new Set(existingRounds.map((r) => r.fake_title.toLowerCase()));
  const sql = getSql();

  for (const bot of bots) {
    if (submittedAuthors.has(bot.id)) continue;
    const title = pickBotTitle(usedTitles);
    const roundId = randomUUID();
    if (!sql) {
      const store = getMemoryStore();
      const list = store.rounds.get(code) ?? [];
      list.push({
        id: roundId,
        room_code: code,
        match_number: matchNumber,
        author_player_id: bot.id,
        fake_title: title,
        options: [],
        turn_order: 0,
        scored: false,
      });
      store.rounds.set(code, list);
    } else {
      await sql`
        INSERT INTO game_rounds (id, room_code, match_number, author_player_id, fake_title, options, turn_order)
        VALUES (${roundId}, ${code}, ${matchNumber}, ${bot.id}, ${title}, '[]'::jsonb, 0)
        ON CONFLICT (room_code, match_number, author_player_id) DO NOTHING
      `;
    }
  }
}

async function castBotVotesForRound(code: string, round: RoundRow, players: PlayerRow[]) {
  const eligibleBots = players.filter((p) => p.is_bot && p.id !== round.author_player_id);
  if (eligibleBots.length === 0) return;

  const options = parseOptions(round.options);
  if (options.length === 0) return;

  const existingVotes = await dbGetVotesForRound(round.id);
  const votedIds = new Set(existingVotes.map((v) => v.voter_player_id));
  const sql = getSql();

  for (const bot of eligibleBots) {
    if (votedIds.has(bot.id)) continue;
    // Bots guess the fake title ~40% of the time, otherwise get fooled by a real movie
    const fakeOption = options.find((o) => o.isFake);
    const realOptions = options.filter((o) => !o.isFake);
    const pickFake = Math.random() < 0.4 && fakeOption;
    const chosen = pickFake
      ? fakeOption
      : realOptions[Math.floor(Math.random() * realOptions.length)] ?? options[0];

    const otherPlayers = players.filter((p) => p.id !== bot.id);
    const botAuthorGuess =
      otherPlayers.length > 0
        ? otherPlayers[Math.floor(Math.random() * otherPlayers.length)].id
        : null;

    const voteId = randomUUID();
    if (!sql) {
      const store = getMemoryStore();
      const list = store.votes.get(round.id) ?? [];
      list.push({
        id: voteId,
        round_id: round.id,
        room_code: code,
        voter_player_id: bot.id,
        option_id: chosen.id,
        double_down: false,
        guessed_author_id: botAuthorGuess,
        author_guess_done: true,
      });
      store.votes.set(round.id, list);
    } else {
      await sql`
        INSERT INTO game_votes (id, round_id, room_code, voter_player_id, option_id, double_down, guessed_author_id, author_guess_done)
        VALUES (${voteId}, ${round.id}, ${code}, ${bot.id}, ${chosen.id}, FALSE, ${botAuthorGuess}, TRUE)
        ON CONFLICT (round_id, voter_player_id) DO NOTHING
      `;
    }
  }
}

export async function startGame(code: string, requesterId: string): Promise<void> {
  const normalized = code.trim().toUpperCase();
  const room = await dbGetRoom(normalized);
  if (!room) throw new Error("Room not found.");
  if (room.host_player_id !== requesterId && room.phase === "lobby") {
    throw new Error("Only the host can start the game.");
  }

  const players = await dbGetPlayers(normalized);
  if (players.length < 2) {
    throw new Error("Need at least 2 players to start. Add a Holiday Bot or invite a friend!");
  }

  const nextMatch = room.phase === "lobby" ? room.match_number : room.match_number + 1;
  const endsAt = new Date(Date.now() + room.write_seconds * 1000);
  const sql = getSql();

  if (!sql) {
    room.phase = "writing";
    room.end_reason = null;
    room.match_number = nextMatch;
    room.current_turn_index = 0;
    room.phase_ends_at = endsAt;
    for (const p of players) {
      p.score = 0;
      p.streak = 0;
      p.double_down_used = false;
    }
  } else {
    await ensureSchema();
    await sql`
      UPDATE game_players
      SET score = 0, streak = 0, double_down_used = FALSE
      WHERE room_code = ${normalized}
    `;
    await sql`
      UPDATE game_rooms
      SET phase = 'writing',
          end_reason = NULL,
          match_number = ${nextMatch},
          current_turn_index = 0,
          phase_ends_at = ${endsAt.toISOString()},
          updated_at = NOW()
      WHERE code = ${normalized}
    `;
  }

  await seedBotSubmissions(normalized, nextMatch, players);
}

async function finalizeWritingPhase(room: RoomRow): Promise<void> {
  const players = await dbGetPlayers(room.code);
  const rounds = await dbGetRounds(room.code, room.match_number);
  const sql = getSql();

  const humanPlayerIds = new Set(players.filter((p) => !p.is_bot).map((p) => p.id));
  const humanSubmissions = rounds.filter((r) => humanPlayerIds.has(r.author_player_id));

  // Automatically end the game if no human players submitted a title
  if (humanPlayerIds.size > 0 && humanSubmissions.length === 0) {
    if (!sql) {
      if (room.phase !== "writing") return;
      room.phase = "results";
      room.end_reason = "no_human_titles";
      room.phase_ends_at = null;
    } else {
      await sql`
        UPDATE game_rooms
        SET phase = 'results',
            end_reason = 'no_human_titles',
            phase_ends_at = NULL,
            updated_at = NOW()
        WHERE code = ${room.code} AND phase = 'writing' AND match_number = ${room.match_number}
      `;
    }
    return;
  }

  if (rounds.length === 0) {
    if (!sql) {
      if (room.phase !== "writing") return;
      room.phase = "results";
      room.end_reason = "no_human_titles";
      room.phase_ends_at = null;
    } else {
      await sql`
        UPDATE game_rooms
        SET phase = 'results',
            end_reason = 'no_human_titles',
            phase_ends_at = NULL,
            updated_at = NOW()
        WHERE code = ${room.code} AND phase = 'writing' AND match_number = ${room.match_number}
      `;
    }
    return;
  }

  const ordered = shuffle(rounds);
  const usedRealTitles = new Set<string>();
  const voteEndsAt = new Date(Date.now() + room.vote_seconds * 1000);

  if (!sql) {
    if (room.phase !== "writing") return;
    ordered.forEach((r, idx) => {
      r.turn_order = idx;
      r.options = buildOptionsForFakeTitle(r.fake_title, usedRealTitles);
    });
    room.phase = "voting";
    room.current_turn_index = 0;
    room.phase_ends_at = voteEndsAt;
  } else {
    // Atomic claim so only one concurrent request finalizes writing
    const claimed = (await sql`
      UPDATE game_rooms
      SET phase = 'voting',
          current_turn_index = 0,
          phase_ends_at = ${voteEndsAt.toISOString()},
          updated_at = NOW()
      WHERE code = ${room.code} AND phase = 'writing' AND match_number = ${room.match_number}
      RETURNING code
    `) as { code: string }[];
    if (claimed.length === 0) return;

    for (let idx = 0; idx < ordered.length; idx++) {
      const r = ordered[idx];
      const opts = buildOptionsForFakeTitle(r.fake_title, usedRealTitles);
      await sql`
        UPDATE game_rounds
        SET turn_order = ${idx}, options = ${JSON.stringify(opts)}::jsonb
        WHERE id = ${r.id}
      `;
      r.turn_order = idx;
      r.options = opts;
    }
  }

  if (ordered[0]) {
    await castBotVotesForRound(room.code, ordered[0], players);
    await maybeRevealIfAllVoted(room, ordered[0], players);
  }
}

async function maybeRevealIfAllVoted(
  room: RoomRow,
  round: RoundRow,
  players: PlayerRow[],
): Promise<boolean> {
  const votes = await dbGetVotesForRound(round.id);
  const eligibleCount = players.filter((p) => p.id !== round.author_player_id).length;
  const completedVotes = votes.filter(
    (v) => v.voter_player_id !== round.author_player_id && v.author_guess_done,
  ).length;
  if (eligibleCount === 0 || completedVotes >= eligibleCount) {
    await scoreAndRevealRound(room, round);
    return true;
  }
  return false;
}

export async function submitFakeTitle(code: string, playerId: string, rawTitle: string): Promise<void> {
  const normalized = code.trim().toUpperCase();
  const room = await dbGetRoom(normalized);
  if (!room) throw new Error("Room not found.");
  if (room.phase !== "writing") throw new Error("Submissions are already closed for this round.");

  const title = sanitizeTitle(rawTitle);
  if (title.length < 3) {
    throw new Error("Give your movie a title of at least 3 characters.");
  }

  const realMatch = findMatchingRealTitle(title);
  if (realMatch) {
    throw new Error(
      `That's a real Hallmark movie ("${realMatch.title}")! Make up a fake one instead.`,
    );
  }

  const players = await dbGetPlayers(normalized);
  if (!players.some((p) => p.id === playerId)) {
    throw new Error("You are not in this room.");
  }

  const sql = getSql();
  if (!sql) {
    const store = getMemoryStore();
    const list = store.rounds.get(normalized) ?? [];
    const existing = list.find(
      (r) => r.match_number === room.match_number && r.author_player_id === playerId,
    );
    if (existing) {
      existing.fake_title = title;
    } else {
      list.push({
        id: randomUUID(),
        room_code: normalized,
        match_number: room.match_number,
        author_player_id: playerId,
        fake_title: title,
        options: [],
        turn_order: 0,
        scored: false,
      });
      store.rounds.set(normalized, list);
    }
  } else {
    await ensureSchema();
    const roundId = randomUUID();
    await sql`
      INSERT INTO game_rounds (id, room_code, match_number, author_player_id, fake_title, options, turn_order)
      VALUES (${roundId}, ${normalized}, ${room.match_number}, ${playerId}, ${title}, '[]'::jsonb, 0)
      ON CONFLICT (room_code, match_number, author_player_id)
      DO UPDATE SET fake_title = EXCLUDED.fake_title
    `;
  }

  const rounds = await dbGetRounds(normalized, room.match_number);
  if (rounds.length >= players.length) {
    await finalizeWritingPhase(room);
  }
}

async function scoreAndRevealRound(room: RoomRow, round: RoundRow): Promise<void> {
  const sql = getSql();
  const players = await dbGetPlayers(room.code);
  const votes = await dbGetVotesForRound(round.id);
  const options = parseOptions(round.options);
  const fakeOption = options.find((o) => o.isFake);
  if (!fakeOption) return;

  let canScore = false;
  if (!sql) {
    if (!round.scored) {
      round.scored = true;
      canScore = true;
    }
  } else {
    const claimed = (await sql`
      UPDATE game_rounds
      SET scored = TRUE
      WHERE id = ${round.id} AND scored = FALSE
      RETURNING id
    `) as { id: string }[];
    canScore = claimed.length > 0;
  }

  if (canScore) {
    let fooledCount = 0;
    for (const vote of votes) {
      if (vote.voter_player_id === round.author_player_id) continue;
      const voter = players.find((p) => p.id === vote.voter_player_id);
      if (!voter) continue;

      const isCorrect = vote.option_id === fakeOption.id;
      let delta = 0;
      let nextStreak = voter.streak;

      if (isCorrect) {
        nextStreak = voter.streak + 1;
        delta = vote.double_down ? DOUBLE_DOWN_WIN_POINTS : CORRECT_VOTE_POINTS;
        if (nextStreak >= 2) {
          delta += STREAK_BONUS_POINTS;
        }
      } else {
        fooledCount += 1;
        nextStreak = 0;
        delta = vote.double_down ? DOUBLE_DOWN_LOSS_PENALTY : 0;
      }

      if (vote.guessed_author_id && vote.guessed_author_id === round.author_player_id) {
        delta += AUTHOR_GUESS_BONUS_POINTS;
      }

      const nextScore = Math.max(0, voter.score + delta);
      if (!sql) {
        voter.score = nextScore;
        voter.streak = nextStreak;
        if (vote.double_down) voter.double_down_used = true;
      } else {
        await sql`
          UPDATE game_players
          SET score = ${nextScore},
              streak = ${nextStreak},
              double_down_used = double_down_used OR ${vote.double_down}
          WHERE id = ${voter.id}
        `;
      }
    }

    if (fooledCount > 0) {
      const author = players.find((p) => p.id === round.author_player_id);
      if (author) {
        const authorBonus = fooledCount * FOOLED_PLAYER_POINTS;
        if (!sql) {
          author.score += authorBonus;
        } else {
          await sql`
            UPDATE game_players
            SET score = score + ${authorBonus}
            WHERE id = ${author.id}
          `;
        }
      }
    }
  }

  const revealEndsAt = new Date(Date.now() + REVEAL_SECONDS * 1000);
  if (!sql) {
    room.phase = "reveal";
    room.phase_ends_at = revealEndsAt;
  } else {
    await sql`
      UPDATE game_rooms
      SET phase = 'reveal',
          phase_ends_at = ${revealEndsAt.toISOString()},
          updated_at = NOW()
      WHERE code = ${room.code} AND phase = 'voting'
    `;
  }
}

export async function submitVote(params: {
  code: string;
  playerId: string;
  optionId: string;
  doubleDown?: boolean;
}): Promise<void> {
  const normalized = params.code.trim().toUpperCase();
  const room = await dbGetRoom(normalized);
  if (!room) throw new Error("Room not found.");
  if (room.phase !== "voting") throw new Error("Voting is not open right now.");

  const players = await dbGetPlayers(normalized);
  const voter = players.find((p) => p.id === params.playerId);
  if (!voter) throw new Error("You are not in this room.");

  const rounds = await dbGetRounds(normalized, room.match_number);
  const currentRound = rounds[room.current_turn_index];
  if (!currentRound) throw new Error("No active title to vote on.");

  if (currentRound.author_player_id === voter.id) {
    throw new Error("You wrote this fake title — sit back and see who you fool!");
  }

  const options = parseOptions(currentRound.options);
  if (!options.some((o) => o.id === params.optionId)) {
    throw new Error("Invalid title choice.");
  }

  const useDoubleDown = Boolean(params.doubleDown) && !voter.double_down_used;
  const sql = getSql();

  if (!sql) {
    const store = getMemoryStore();
    const list = store.votes.get(currentRound.id) ?? [];
    if (!list.some((v) => v.voter_player_id === voter.id)) {
      list.push({
        id: randomUUID(),
        round_id: currentRound.id,
        room_code: normalized,
        voter_player_id: voter.id,
        option_id: params.optionId,
        double_down: useDoubleDown,
        guessed_author_id: null,
        author_guess_done: false,
      });
      store.votes.set(currentRound.id, list);
    }
  } else {
    await ensureSchema();
    const voteId = randomUUID();
    await sql`
      INSERT INTO game_votes (id, round_id, room_code, voter_player_id, option_id, double_down, guessed_author_id, author_guess_done)
      VALUES (${voteId}, ${currentRound.id}, ${normalized}, ${voter.id}, ${params.optionId}, ${useDoubleDown}, NULL, FALSE)
      ON CONFLICT (round_id, voter_player_id) DO NOTHING
    `;
  }

  await maybeRevealIfAllVoted(room, currentRound, players);
}

export async function submitAuthorGuess(params: {
  code: string;
  playerId: string;
  guessedAuthorId: string | null;
}): Promise<void> {
  const normalized = params.code.trim().toUpperCase();
  const room = await dbGetRoom(normalized);
  if (!room) throw new Error("Room not found.");
  if (room.phase !== "voting") throw new Error("Voting is not open right now.");

  const players = await dbGetPlayers(normalized);
  const voter = players.find((p) => p.id === params.playerId);
  if (!voter) throw new Error("You are not in this room.");

  const rounds = await dbGetRounds(normalized, room.match_number);
  const currentRound = rounds[room.current_turn_index];
  if (!currentRound) throw new Error("No active title to vote on.");

  if (currentRound.author_player_id === voter.id) {
    throw new Error("You wrote this fake title — you can't guess the author!");
  }

  const votes = await dbGetVotesForRound(currentRound.id);
  const existingVote = votes.find((v) => v.voter_player_id === voter.id);
  if (!existingVote) {
    throw new Error("Vote on which title is fake first.");
  }

  const guessedId = params.guessedAuthorId ? params.guessedAuthorId.trim() : null;
  if (guessedId !== null) {
    if (guessedId === voter.id) {
      throw new Error("You can't pick yourself as the author.");
    }
    if (!players.some((p) => p.id === guessedId)) {
      throw new Error("Invalid player selection.");
    }
  }

  const sql = getSql();
  if (!sql) {
    existingVote.guessed_author_id = guessedId;
    existingVote.author_guess_done = true;
  } else {
    await ensureSchema();
    await sql`
      UPDATE game_votes
      SET guessed_author_id = ${guessedId},
          author_guess_done = TRUE
      WHERE round_id = ${currentRound.id} AND voter_player_id = ${voter.id}
    `;
  }

  await maybeRevealIfAllVoted(room, currentRound, players);
}

async function recordMatchProfiles(room: RoomRow): Promise<void> {
  const sql = getSql();
  if (!sql) {
    if (room.results_recorded_match >= room.match_number) return;
    room.results_recorded_match = room.match_number;
  } else {
    const claimed = (await sql`
      UPDATE game_rooms
      SET results_recorded_match = ${room.match_number}
      WHERE code = ${room.code} AND results_recorded_match < ${room.match_number}
      RETURNING code
    `) as { code: string }[];
    if (claimed.length === 0) return;
  }

  const players = await dbGetPlayers(room.code);
  const rounds = await dbGetRounds(room.code, room.match_number);
  const votes = await dbGetVotesForMatch(
    room.code,
    rounds.map((r) => r.id),
  );

  const sortedPlayers = [...players].sort((a, b) => b.score - a.score);
  const topScore = sortedPlayers[0]?.score ?? 0;

  const discoveredSet = new Set<string>();
  for (const r of rounds) {
    for (const opt of parseOptions(r.options)) {
      if (!opt.isFake) discoveredSet.add(opt.title);
    }
  }
  const matchMovies = Array.from(discoveredSet);

  for (const player of players) {
    if (!player.user_id || player.is_bot) continue;

    let correctGuesses = 0;
    let playersFooled = 0;
    let bestHoaxTitle: string | null = null;
    let bestHoaxFooled = 0;

    for (const r of rounds) {
      const opts = parseOptions(r.options);
      const fakeOpt = opts.find((o) => o.isFake);
      if (!fakeOpt) continue;
      const rVotes = votes.filter((v) => v.round_id === r.id);

      if (r.author_player_id === player.id) {
        const fooled = rVotes.filter(
          (v) => v.voter_player_id !== player.id && v.option_id !== fakeOpt.id,
        ).length;
        playersFooled += fooled;
        if (fooled >= bestHoaxFooled) {
          bestHoaxFooled = fooled;
          bestHoaxTitle = r.fake_title;
        }
      } else {
        const myVote = rVotes.find((v) => v.voter_player_id === player.id);
        if (myVote && myVote.option_id === fakeOpt.id) {
          correctGuesses += 1;
        }
      }
    }

    const won = player.score === topScore && topScore > 0;

    if (!sql) {
      const store = getMemoryStore();
      const prev = store.profiles.get(player.user_id) ?? {
        gamesPlayed: 0,
        gamesWon: 0,
        correctGuesses: 0,
        playersFooled: 0,
        totalPoints: 0,
        bestHoaxTitle: null,
        bestHoaxFooled: 0,
        discoveredMovies: [],
      };
      const mergedMovies = Array.from(new Set([...prev.discoveredMovies, ...matchMovies]));
      store.profiles.set(player.user_id, {
        gamesPlayed: prev.gamesPlayed + 1,
        gamesWon: prev.gamesWon + (won ? 1 : 0),
        correctGuesses: prev.correctGuesses + correctGuesses,
        playersFooled: prev.playersFooled + playersFooled,
        totalPoints: prev.totalPoints + player.score,
        bestHoaxTitle:
          bestHoaxFooled >= prev.bestHoaxFooled && bestHoaxTitle ? bestHoaxTitle : prev.bestHoaxTitle,
        bestHoaxFooled: Math.max(prev.bestHoaxFooled, bestHoaxFooled),
        discoveredMovies: mergedMovies,
      });
    } else {
      const existing = (await sql`
        SELECT games_played, games_won, correct_guesses, players_fooled, total_points,
               best_hoax_title, best_hoax_fooled, discovered_movies
        FROM player_profiles
        WHERE user_id = ${player.user_id}
        LIMIT 1
      `) as {
        games_played: number;
        games_won: number;
        correct_guesses: number;
        players_fooled: number;
        total_points: number;
        best_hoax_title: string | null;
        best_hoax_fooled: number;
        discovered_movies: string[] | string;
      }[];

      const prev = existing[0];
      const prevMovies = prev
        ? Array.isArray(prev.discovered_movies)
          ? prev.discovered_movies
          : JSON.parse(String(prev.discovered_movies || "[]"))
        : [];
      const mergedMovies = Array.from(new Set([...prevMovies, ...matchMovies]));
      const nextBestTitle =
        bestHoaxTitle && bestHoaxFooled >= (prev?.best_hoax_fooled ?? 0)
          ? bestHoaxTitle
          : prev?.best_hoax_title ?? bestHoaxTitle;
      const nextBestFooled = Math.max(prev?.best_hoax_fooled ?? 0, bestHoaxFooled);

      await sql`
        INSERT INTO player_profiles (
          user_id, games_played, games_won, correct_guesses, players_fooled,
          total_points, best_hoax_title, best_hoax_fooled, discovered_movies, updated_at
        )
        VALUES (
          ${player.user_id}, 1, ${won ? 1 : 0}, ${correctGuesses}, ${playersFooled},
          ${player.score}, ${nextBestTitle}, ${nextBestFooled}, ${JSON.stringify(mergedMovies)}::jsonb, NOW()
        )
        ON CONFLICT (user_id) DO UPDATE SET
          games_played = player_profiles.games_played + 1,
          games_won = player_profiles.games_won + ${won ? 1 : 0},
          correct_guesses = player_profiles.correct_guesses + ${correctGuesses},
          players_fooled = player_profiles.players_fooled + ${playersFooled},
          total_points = player_profiles.total_points + ${player.score},
          best_hoax_title = ${nextBestTitle},
          best_hoax_fooled = ${nextBestFooled},
          discovered_movies = ${JSON.stringify(mergedMovies)}::jsonb,
          updated_at = NOW()
      `;
    }
  }
}

export async function advanceFromReveal(code: string): Promise<void> {
  const normalized = code.trim().toUpperCase();
  const room = await dbGetRoom(normalized);
  if (!room || room.phase !== "reveal") return;

  const rounds = await dbGetRounds(normalized, room.match_number);
  const players = await dbGetPlayers(normalized);
  const nextTurn = room.current_turn_index + 1;
  const sql = getSql();

  if (nextTurn >= rounds.length) {
    if (!sql) {
      room.phase = "results";
      room.end_reason = "completed";
      room.phase_ends_at = null;
    } else {
      await sql`
        UPDATE game_rooms
        SET phase = 'results', end_reason = 'completed', phase_ends_at = NULL, updated_at = NOW()
        WHERE code = ${normalized} AND phase = 'reveal' AND current_turn_index = ${room.current_turn_index}
      `;
    }
    await recordMatchProfiles(room);
    return;
  }

  const voteEndsAt = new Date(Date.now() + room.vote_seconds * 1000);
  if (!sql) {
    room.phase = "voting";
    room.current_turn_index = nextTurn;
    room.phase_ends_at = voteEndsAt;
  } else {
    const claimed = (await sql`
      UPDATE game_rooms
      SET phase = 'voting',
          current_turn_index = ${nextTurn},
          phase_ends_at = ${voteEndsAt.toISOString()},
          updated_at = NOW()
      WHERE code = ${normalized} AND phase = 'reveal' AND current_turn_index = ${room.current_turn_index}
      RETURNING code
    `) as { code: string }[];
    if (claimed.length === 0) return;
  }

  const nextRound = rounds[nextTurn];
  if (nextRound) {
    await castBotVotesForRound(normalized, nextRound, players);
    const updatedRoom = (await dbGetRoom(normalized)) ?? room;
    await maybeRevealIfAllVoted(updatedRoom, nextRound, players);
  }
}

export async function endGame(code: string, requesterId: string): Promise<void> {
  const normalized = code.trim().toUpperCase();
  const room = await dbGetRoom(normalized);
  if (!room) throw new Error("Room not found.");
  if (room.host_player_id !== requesterId) {
    throw new Error("Only the host can end the game.");
  }
  if (room.phase === "lobby") {
    throw new Error("The game hasn't started yet.");
  }
  if (room.phase === "results") return;

  const rounds = await dbGetRounds(normalized, room.match_number);
  const anyRoundScored = rounds.some((r) => r.scored);
  const sql = getSql();

  if (!sql) {
    room.phase = "results";
    room.end_reason = "ended_by_host";
    room.phase_ends_at = null;
  } else {
    await ensureSchema();
    await sql`
      UPDATE game_rooms
      SET phase = 'results',
          end_reason = 'ended_by_host',
          phase_ends_at = NULL,
          updated_at = NOW()
      WHERE code = ${normalized} AND phase IN ('writing', 'voting', 'reveal')
    `;
  }

  if (anyRoundScored) {
    await recordMatchProfiles(room);
  }
}

async function checkTimersAndAutoAdvance(room: RoomRow): Promise<RoomRow> {
  // If we're in voting and all eligible non-author players have already voted, reveal immediately.
  if (room.phase === "voting") {
    const rounds = await dbGetRounds(room.code, room.match_number);
    const currentRound = rounds[room.current_turn_index];
    if (currentRound) {
      const players = await dbGetPlayers(room.code);
      const advanced = await maybeRevealIfAllVoted(room, currentRound, players);
      if (advanced) {
        return (await dbGetRoom(room.code)) ?? room;
      }
    }
  }

  const endsAt = toTimestamp(room.phase_ends_at);
  const now = Date.now();
  if (!endsAt || now < endsAt) return room;

  if (room.phase === "writing") {
    await finalizeWritingPhase(room);
  } else if (room.phase === "voting") {
    const rounds = await dbGetRounds(room.code, room.match_number);
    const currentRound = rounds[room.current_turn_index];
    if (currentRound) {
      await scoreAndRevealRound(room, currentRound);
    }
  } else if (room.phase === "reveal") {
    await advanceFromReveal(room.code);
  }

  return (await dbGetRoom(room.code)) ?? room;
}

export async function getRoomState(code: string, playerId?: string | null): Promise<RoomStateView | null> {
  const initialRoom = await dbGetRoom(code);
  if (!initialRoom) return null;

  const room = await checkTimersAndAutoAdvance(initialRoom);
  const players = await dbGetPlayers(room.code);
  const rounds = await dbGetRounds(room.code, room.match_number);
  const submittedAuthors = new Set(rounds.map((r) => r.author_player_id));

  const currentRoundRow =
    room.phase === "voting" || room.phase === "reveal"
      ? rounds[room.current_turn_index] ?? null
      : null;

  const currentVotes = currentRoundRow ? await dbGetVotesForRound(currentRoundRow.id) : [];
  const votedPlayerIds = new Set(currentVotes.map((v) => v.voter_player_id));

  const playerViews: PlayerView[] = players.map((p) => ({
    id: p.id,
    name: p.name,
    avatar: sanitizeAvatar(p.avatar),
    isBot: p.is_bot,
    isHost: p.id === room.host_player_id,
    score: p.score,
    streak: p.streak,
    doubleDownUsed: p.double_down_used,
    hasSubmitted: submittedAuthors.has(p.id),
    hasVoted: votedPlayerIds.has(p.id),
  }));

  const me = playerId ? playerViews.find((p) => p.id === playerId) ?? null : null;
  const myRound = playerId ? rounds.find((r) => r.author_player_id === playerId) ?? null : null;

  let currentRound: CurrentRoundView | null = null;
  if (currentRoundRow) {
    const author = playerViews.find((p) => p.id === currentRoundRow.author_player_id);
    const options = parseOptions(currentRoundRow.options);
    const myVote = playerId ? currentVotes.find((v) => v.voter_player_id === playerId) ?? null : null;
    const eligibleVoterCount = players.filter((p) => p.id !== currentRoundRow.author_player_id).length;

    let reveal: CurrentRoundView["reveal"] = undefined;
    if (room.phase === "reveal") {
      const fakeOption = options.find((o) => o.isFake);
      const breakdown: OptionVoteBreakdown[] = options.map((opt) => {
        const optVotes = currentVotes.filter((v) => v.option_id === opt.id);
        return {
          optionId: opt.id,
          title: opt.title,
          isFake: opt.isFake,
          year: opt.year,
          voteCount: optVotes.length,
          voters: optVotes
            .map((v) => {
              const vp = playerViews.find((p) => p.id === v.voter_player_id);
              return vp
                ? { id: vp.id, name: vp.name, avatar: vp.avatar, doubleDown: v.double_down }
                : null;
            })
            .filter((x): x is NonNullable<typeof x> => x !== null),
        };
      });

      const deltas: RoundScoreDelta[] = [];
      const correctAuthorGuessers: { id: string; name: string; avatar: AvatarId }[] = [];
      let fooledCount = 0;

      for (const vote of currentVotes) {
        if (vote.voter_player_id === currentRoundRow.author_player_id) continue;
        const vp = playerViews.find((p) => p.id === vote.voter_player_id);
        if (!vp || !fakeOption) continue;

        const guessedAuthorRight =
          Boolean(vote.guessed_author_id) &&
          vote.guessed_author_id === currentRoundRow.author_player_id;
        const authorBonus = guessedAuthorRight ? AUTHOR_GUESS_BONUS_POINTS : 0;
        if (guessedAuthorRight) {
          correctAuthorGuessers.push({ id: vp.id, name: vp.name, avatar: vp.avatar });
        }

        if (vote.option_id === fakeOption.id) {
          const base = vote.double_down ? DOUBLE_DOWN_WIN_POINTS : CORRECT_VOTE_POINTS;
          const streakBonus = vp.streak >= 2 ? STREAK_BONUS_POINTS : 0;
          const parts: string[] = [
            vote.double_down ? "Double Down hit" : "Spotted fake",
          ];
          if (streakBonus > 0) parts.push("Streak");
          if (guessedAuthorRight) parts.push("Guessed author");

          deltas.push({
            playerId: vp.id,
            name: vp.name,
            avatar: vp.avatar,
            delta: base + streakBonus + authorBonus,
            reason: `${parts.join(" + ")}!`,
          });
        } else {
          fooledCount += 1;
          const totalDelta = (vote.double_down ? DOUBLE_DOWN_LOSS_PENALTY : 0) + authorBonus;
          if (vote.double_down && guessedAuthorRight) {
            deltas.push({
              playerId: vp.id,
              name: vp.name,
              avatar: vp.avatar,
              delta: totalDelta,
              reason: "Double Down backfired · Guessed author (+50)",
            });
          } else if (vote.double_down) {
            deltas.push({
              playerId: vp.id,
              name: vp.name,
              avatar: vp.avatar,
              delta: DOUBLE_DOWN_LOSS_PENALTY,
              reason: "Double Down backfired",
            });
          } else if (guessedAuthorRight) {
            deltas.push({
              playerId: vp.id,
              name: vp.name,
              avatar: vp.avatar,
              delta: AUTHOR_GUESS_BONUS_POINTS,
              reason: "Guessed the author!",
            });
          }
        }
      }

      if (fooledCount > 0 && author) {
        deltas.unshift({
          playerId: author.id,
          name: author.name,
          avatar: author.avatar,
          delta: fooledCount * FOOLED_PLAYER_POINTS,
          reason: `Fooled ${fooledCount} ${fooledCount === 1 ? "player" : "players"}!`,
        });
      }

      reveal = {
        fakeOptionId: fakeOption?.id ?? "",
        fakeTitle: currentRoundRow.fake_title,
        breakdown,
        deltas,
        fooledCount,
        correctAuthorGuessers,
        myAuthorGuessCorrect: Boolean(
          myVote?.guessed_author_id &&
            myVote.guessed_author_id === currentRoundRow.author_player_id,
        ),
      };
    }

    currentRound = {
      roundId: currentRoundRow.id,
      turnIndex: room.current_turn_index,
      totalTurns: rounds.length,
      authorId: room.phase === "reveal" ? currentRoundRow.author_player_id : "",
      authorName: room.phase === "reveal" ? (author?.name ?? "Mystery Writer") : "",
      authorAvatar: room.phase === "reveal" ? (author?.avatar ?? "star") : "star",
      isCurrentUserAuthor: Boolean(playerId && currentRoundRow.author_player_id === playerId),
      options: options.map((o) => ({ id: o.id, title: o.title })),
      eligibleVoterCount,
      votesCastCount: currentVotes.filter((v) => v.author_guess_done).length,
      myVoteOptionId: myVote?.option_id ?? null,
      myDoubleDown: myVote?.double_down ?? false,
      myGuessedAuthorId: myVote?.guessed_author_id ?? null,
      myAuthorGuessDone: myVote?.author_guess_done ?? false,
      authorBonusPoints: AUTHOR_GUESS_BONUS_POINTS,
      reveal,
    };
  }

  const discoveredMovies = Array.from(
    new Set(
      rounds.flatMap((r) =>
        parseOptions(r.options)
          .filter((o) => !o.isFake)
          .map((o) => o.title),
      ),
    ),
  );

  let results: RoomStateView["results"] = undefined;
  if (room.phase === "results") {
    const matchVotes = await dbGetVotesForMatch(
      room.code,
      rounds.map((r) => r.id),
    );
    const enriched = playerViews.map((p) => {
      let correctGuesses = 0;
      let playersFooled = 0;
      let bestHoaxTitle: string | null = null;
      let bestHoaxFooled = -1;

      for (const r of rounds) {
        const opts = parseOptions(r.options);
        const fakeOpt = opts.find((o) => o.isFake);
        if (!fakeOpt) continue;
        const rVotes = matchVotes.filter((v) => v.round_id === r.id);

        if (r.author_player_id === p.id) {
          const fooled = rVotes.filter(
            (v) => v.voter_player_id !== p.id && v.option_id !== fakeOpt.id,
          ).length;
          playersFooled += fooled;
          if (fooled > bestHoaxFooled) {
            bestHoaxFooled = fooled;
            bestHoaxTitle = r.fake_title;
          }
        } else {
          const myVote = rVotes.find((v) => v.voter_player_id === p.id);
          if (myVote && myVote.option_id === fakeOpt.id) {
            correctGuesses += 1;
          }
        }
      }

      return { ...p, correctGuesses, playersFooled, bestHoaxTitle };
    });

    enriched.sort((a, b) => b.score - a.score || b.playersFooled - a.playersFooled);

    const rankings = enriched.map((p, index) => ({
      ...p,
      rank: index + 1,
    }));

    const awards: FinalAward[] = [];
    const topTrickster = [...enriched].sort((a, b) => b.playersFooled - a.playersFooled)[0];
    if (topTrickster && topTrickster.playersFooled > 0) {
      awards.push({
        title: "Master of Hoaxes",
        playerName: topTrickster.name,
        detail: `Fooled ${topTrickster.playersFooled} ${topTrickster.playersFooled === 1 ? "player" : "players"} with "${topTrickster.bestHoaxTitle}"`,
      });
    }
    const topSleuth = [...enriched].sort((a, b) => b.correctGuesses - a.correctGuesses)[0];
    if (topSleuth && topSleuth.correctGuesses > 0) {
      awards.push({
        title: "Hallmark Historian",
        playerName: topSleuth.name,
        detail: `Spotted ${topSleuth.correctGuesses} fake ${topSleuth.correctGuesses === 1 ? "title" : "titles"}`,
      });
    }

    results = { rankings, awards };
  }

  return {
    code: room.code,
    phase: room.phase,
    endReason: room.phase === "results" ? (room.end_reason ?? "completed") : null,
    matchNumber: room.match_number,
    serverTime: Date.now(),
    phaseEndsAt: toTimestamp(room.phase_ends_at),
    writeSeconds: room.write_seconds,
    voteSeconds: room.vote_seconds,
    storageMode: getSql() ? "postgres" : "memory",
    players: playerViews,
    me,
    mySubmittedTitle: myRound?.fake_title ?? null,
    currentRound,
    discoveredMovies,
    results,
  };
}

export async function getPlayerProfile(userId: string): Promise<PlayerProfileStats> {
  const sql = getSql();
  const empty: PlayerProfileStats = {
    gamesPlayed: 0,
    gamesWon: 0,
    correctGuesses: 0,
    playersFooled: 0,
    totalPoints: 0,
    bestHoaxTitle: null,
    bestHoaxFooled: 0,
    discoveredMovies: [],
  };

  if (!sql) {
    return getMemoryStore().profiles.get(userId) ?? empty;
  }

  await ensureSchema();
  const rows = (await sql`
    SELECT games_played, games_won, correct_guesses, players_fooled, total_points,
           best_hoax_title, best_hoax_fooled, discovered_movies
    FROM player_profiles
    WHERE user_id = ${userId}
    LIMIT 1
  `) as {
    games_played: number;
    games_won: number;
    correct_guesses: number;
    players_fooled: number;
    total_points: number;
    best_hoax_title: string | null;
    best_hoax_fooled: number;
    discovered_movies: string[] | string;
  }[];

  const row = rows[0];
  if (!row) return empty;

  return {
    gamesPlayed: row.games_played,
    gamesWon: row.games_won,
    correctGuesses: row.correct_guesses,
    playersFooled: row.players_fooled,
    totalPoints: row.total_points,
    bestHoaxTitle: row.best_hoax_title,
    bestHoaxFooled: row.best_hoax_fooled,
    discoveredMovies: Array.isArray(row.discovered_movies)
      ? row.discovered_movies
      : JSON.parse(String(row.discovered_movies || "[]")),
  };
}
