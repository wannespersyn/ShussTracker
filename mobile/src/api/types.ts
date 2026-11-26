/**
 * API types
 *
 * Shapes of the /api/v1 responses the app uses (see docs/api-v1.md in the
 * repo root). Dates arrive as ISO strings.
 */
import type { Ruleset } from "@shared/rules";
import type { BoardSettings } from "@shared/board";
export type BetaKey = "wrapped" | "start" | "celebrations" | "mat" | "camera";
export type BetaInfo = { optIn: boolean; newCount: number; features: Record<BetaKey, boolean>; disabled: string[] };

export type Me = {
  user: { id: string; name: string | null; email: string | null; image: string | null; isAdmin: boolean };
  crews: CrewSummary[];
  beta: BetaInfo;
};

export type CrewSummary = {
  id: string;
  name: string;
  members: number;
  games: number;
  lastPlayedAt: string | null;
  createdBy: string;
  isOwner: boolean;
  /** Game, theme and house rules (lib/rules.ts). */
  rules: Ruleset;
};

export type SignInResponse = Me & { token: string; expiresAt: string; created: boolean };

export type Streak = { kind: "W" | "L"; n: number };

export type PlayerInsight = {
  userId: string;
  name: string;
  isGuest: boolean;
  elo: number;
  rank: number;
  move: number;
  eloWeek: number;
  games: number;
  wins: number;
  losses: number;
  winPct: number;
  mama: number;
  form: ("W" | "L")[];
  streak: Streak | null;
  bestWinStreak: number;
  eloHistory: { date: string; elo: number }[];
};

export type DuoInsight = {
  key: string;
  a: { id: string; name: string };
  b: { id: string; name: string };
  games: number;
  wins: number;
  losses: number;
  winPct: number;
  duoElo: number;
  mamaA: number;
  mamaB: number;
  bestWinStreak: number;
  streak: Streak | null;
  recent: { gameId: string; playedAt: string; won: boolean; opponents: string; mama: number; streakAfter: number }[];
};

export type SessionInsight = {
  /** YYYY-MM-DD of the night (games before 06:00 count for the evening before). */
  night: string;
  games: number;
  players: number;
  mvp: { userId: string; name: string; wins: number; eloDelta: number } | null;
  movers: { userId: string; name: string; delta: number }[];
  mamaKings: { names: string[]; count: number } | null;
  ironLiver: { name: string; games: number } | null;
  duoOfNight: { names: string; wins: number; losses: number } | null;
  lines: { userId: string; name: string; games: number; wins: number; mama: number }[];
};

export type CrewDetail = {
  crew: { id: string; name: string; createdBy: string; isOwner: boolean; plan: string; isPro: boolean; inviteCode?: string; rules: Ruleset; rulesSet: boolean; board: BoardSettings };
  insights: {
    players: PlayerInsight[];
    duos: DuoInsight[];
    sessions: SessionInsight[];
    totalGames: number;
    firstGameAt: string | null;
  };
  /** 1 Dec – 6 Jan when the crew keeps Christmas on, else null. */
  season: { key: string; start: string; end: string; daysLeft: number } | null;
  /** That season's board (Elo from 1000); Pro crews only, else null. */
  seasonInsights: CrewDetail["insights"] | null;
  guests: { id: string; name: string; claimToken: string | null }[];
  tournaments: { id: string; name: string; format: string; status: "setup" | "active" | "completed"; createdAt: string }[];
  events: CrewEvent[];
  cameras: { id: string; name: string; calibrating: boolean }[];
};

export type CrewEvent = {
  kind: "bracket" | "rotation";
  id: string;
  href: string;
  name: string;
  format: TournamentFormat | "americano" | "mexicano";
  live: boolean;
  createdAt: string;
  champion: string | null;
  players: number;
};

export type RecordKind = "streak" | "mamaGame" | "mamaLeader" | "kruipLeader";
export type CrewRecord = {
  kind: RecordKind;
  userId: string;
  name: string | null;
  value: number;
  previous: number;
  previousHolder: string | null;
  previousName: string | null;
  at: string;
  gameId: string;
};

export type Reaction = "fire" | "laugh" | "beer" | "skull";
export type ReactionTally = { reaction: Reaction; count: number; reactedByMe: boolean };
export type GameComment = { id: string; userId: string; userName: string; text: string; createdAt: string };

export type GameDetail = {
  game: {
    id: string;
    playedAt: string;
    matType: "2" | "4" | "8";
    createdBy: string;
    crew: { id: string; name: string } | null;
    photoPath: string | null;
    tournamentId: string | null;
    rotationId: string | null;
    canDelete: boolean;
    canEditKruip: boolean;
    teams: {
      id: string;
      label: string;
      finalRank: number | null;
      kruip: boolean;
      players: {
        id: string;
        name: string | null;
        isGuest: boolean;
        eloDelta: number | null;
        shots: Record<"1" | "2" | "3" | "mama" | "mamaOut" | "miss" | "defense", number>;
      }[];
    }[];
  };
  comments: GameComment[];
  reactions: ReactionTally[];
  celebration: CelebrationMoment[];
};

export type RankRow = { rank: number; name: string; initial: string; elo: number; me: boolean };
export type CelebrationMoment =
  | { kind: "win"; elo: number; before: number; after: number; team: string }
  | { kind: "streak"; n: number; record: boolean; team: string; crew: string }
  | { kind: "climb"; from: number; to: number; crew: string; rows: RankRow[]; oldSlot: number; newSlot: number; eloBefore: number; eloAfter: number }
  | { kind: "achievement"; name: string; desc: string; icon: string; have: number; need: number; before: number; rarity: number };

/** The website's night-by-night feed, from GET /crews/{id}/feed. */
export type FeedSessionMeta = { games: number; players: number; mvp: { name: string; wins: number } | null } | null;
export type FeedHighlight = (
  | { kind: "badge"; gameId: string; badge: string; players: string }
  | { kind: "upset"; gameId: string; winners: string; losers: string; gain: number }
  | { kind: "streak"; gameId: string; winners: string; broken: string; n: number; gain: number }
  | { kind: "record"; gameId: string; record: { kind: RecordKind; value: number; previous: number; name: string | null; previousName: string | null } }
  | { kind: "mvp"; gameId: null; name: string; wins: number; eloDelta: number }
) & { reactions: ReactionTally[] | null; commentCount: number | null };
export type FeedNight = {
  night: string;
  session: FeedSessionMeta;
  highlight: FeedHighlight | null;
  games: { id: string; winners: string; losers: string; mama: number; gain: number; reactions: ReactionTally[]; commentCount: number }[];
};
export type CrewFeed = {
  games: FeedGame[];
  records: CrewRecord[];
  nights: FeedNight[];
  older: { night: string; session: FeedSessionMeta }[];
  movers: { userId: string; name: string; move: number; from: number; to: number }[];
};

export type FeedGame = {
  id: string;
  playedAt: string;
  matType: "2" | "4" | "8";
  teams: { label: string; finalRank: number | null; playerNames: string[] }[];
  commentCount: number;
  reactions: ReactionTally[];
  mama: number;
  photoPath: string | null;
};

export type Achievement = {
  id: string;
  cat: "streak" | "games" | "shots" | "social";
  name: string;
  desc: string;
  icon: "flame" | "bolt" | "crown" | "star" | "target";
  have: number;
  need: number;
  got: boolean;
};

export type PlayerProfile = {
  player: { id: string; name: string | null; image: string | null; isGuest: boolean; isSelf: boolean };
  crew: { id: string; name: string; rankedPlayers: number } | null;
  crewStreakRecord: { n: number; userId: string; name: string } | null;
  stats: PlayerInsight | null;
  achievements: Achievement[];
  nemesis: { opponentId: string; opponentName: string; wins: number; losses: number } | null;
  opponents: { userId: string; name: string; timesPlayed: number }[];
  /** End-of-year badges, or null when there's nothing to show. */
  seasonBadges: { key: "xmasShuss" | "newYearThrow" | "winterStreak"; year: number; got: boolean; have: number; need: number }[] | null;
};

export type HeadToHead = {
  a: { id: string; name: string | null; stats: PlayerInsight | null };
  b: { id: string; name: string | null; stats: PlayerInsight | null };
  crew: { id: string; name: string } | null;
  aWins: number;
  bWins: number;
  meetings: { gameId: string; playedAt: string; aWon: boolean; aScore: number; bScore: number; matType: "2" | "4" | "8" }[];
};

export type TournamentFormat = "single_elim" | "double_elim" | "round_robin";
export type TournamentEntrant = { id: string; seed: number; names: string; playerIds: [string, string] };
export type TournamentMatch = {
  id: string;
  bracket: "winners" | "losers" | "grand_final" | "round_robin";
  round: number;
  slot: number;
  entrantA: TournamentEntrant | null;
  entrantB: TournamentEntrant | null;
  winnerEntrantId: string | null;
  gameId: string | null;
};
export type Tournament = {
  id: string;
  name: string;
  format: TournamentFormat;
  status: "setup" | "active" | "completed";
  groupId: string;
  groupName: string;
  winnersRounds: TournamentMatch[][];
  losersRounds: TournamentMatch[][];
  grandFinal: TournamentMatch | null;
  roundRobinRounds: TournamentMatch[][];
  standings: { entrant: TournamentEntrant; wins: number; played: number }[];
  championEntrant: TournamentEntrant | null;
};

export type RecapStory = { kicker: string; big: string; bigSize: number; line: string; foot: string; tone: "amber" | "ink" | "panel" | "red" };
export type Recap = {
  crewName: string;
  monthly: { month: string; slides: RecapStory[] } | null;
  season: {
    label: string;
    showedUp: { games: number; nights: number };
    biggestWin: { winnerNames: string; loserNames: string; margin: number } | null;
    bestDuo: { names: string; wins: number; losses: number } | null;
    redZones: { name: string; count: number } | null;
    topScorer: { name: string; points: number } | null;
    mostGames: { name: string; games: number } | null;
  };
};

export type Idea = {
  id: string;
  text: string;
  status: "new" | "under_review" | "planned" | "in_progress" | "done" | "declined";
  votes: number;
  votedByMe: boolean;
  mine: boolean;
};
