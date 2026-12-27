import type { AvatarId } from "./hallmark-data";

export type GamePhase = "lobby" | "writing" | "voting" | "reveal" | "results";

export type GameEndReason = "completed" | "ended_by_host" | "no_human_titles";

export type TitleOption = {
  id: string;
  title: string;
  isFake: boolean;
  year?: number;
};

export type PlayerView = {
  id: string;
  name: string;
  avatar: AvatarId;
  isBot: boolean;
  isHost: boolean;
  score: number;
  streak: number;
  doubleDownUsed: boolean;
  hasSubmitted: boolean;
  hasVoted: boolean;
};

export type OptionVoteBreakdown = {
  optionId: string;
  title: string;
  isFake: boolean;
  year?: number;
  voteCount: number;
  voters: { id: string; name: string; avatar: AvatarId; doubleDown: boolean }[];
};

export type RoundScoreDelta = {
  playerId: string;
  name: string;
  avatar: AvatarId;
  delta: number;
  reason: string;
};

export type CurrentRoundView = {
  roundId: string;
  turnIndex: number;
  totalTurns: number;
  authorId: string;
  authorName: string;
  authorAvatar: AvatarId;
  isCurrentUserAuthor: boolean;
  options: { id: string; title: string }[];
  eligibleVoterCount: number;
  votesCastCount: number;
  myVoteOptionId: string | null;
  myDoubleDown: boolean;
  myGuessedAuthorId: string | null;
  myAuthorGuessDone: boolean;
  authorBonusPoints: number;
  reveal?: {
    fakeOptionId: string;
    fakeTitle: string;
    breakdown: OptionVoteBreakdown[];
    deltas: RoundScoreDelta[];
    fooledCount: number;
    correctAuthorGuessers: { id: string; name: string; avatar: AvatarId }[];
    myAuthorGuessCorrect: boolean;
  };
};

export type FinalAward = {
  title: string;
  playerName: string;
  detail: string;
};

export type RoomStateView = {
  code: string;
  phase: GamePhase;
  endReason: GameEndReason | null;
  matchNumber: number;
  serverTime: number;
  phaseEndsAt: number | null;
  writeSeconds: number;
  voteSeconds: number;
  storageMode: "postgres" | "memory";
  players: PlayerView[];
  me: PlayerView | null;
  mySubmittedTitle: string | null;
  currentRound: CurrentRoundView | null;
  discoveredMovies: string[];
  results?: {
    rankings: (PlayerView & { rank: number; correctGuesses: number; playersFooled: number; bestHoaxTitle: string | null })[];
    awards: FinalAward[];
  };
};

export type PlayerProfileStats = {
  gamesPlayed: number;
  gamesWon: number;
  correctGuesses: number;
  playersFooled: number;
  totalPoints: number;
  bestHoaxTitle: string | null;
  bestHoaxFooled: number;
  discoveredMovies: string[];
};
