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
  user: { id: string; name: string | null; email: string | null; image: string | null; isAdmin: boolean; cameraAccess?: boolean; provider?: string | null };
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
  /** Owner or admin of this crew (lib/db/crew-roles.ts). */
  isAdmin: boolean;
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

/** A member's role in a crew; the owner is always an admin. */
export type CrewRole = "owner" | "admin" | "member";

/** GET /api/v1/crews/{id}/members */
export type CrewMember = { userId: string; name: string; role: CrewRole; isGuest: boolean };

export type CrewDetail = {
  crew: { id: string; name: string; createdBy: string; isOwner: boolean; role: CrewRole | null; isAdmin: boolean; admins: number; plan: string; isPro: boolean; members: number; proUntil?: string | null; proSource?: string | null; inviteCode?: string; rules: Ruleset; rulesSet: boolean; board: BoardSettings };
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
  /** Christmas card "Deck the tree" during the season: the crew's mama (of `need`) and yours. */
  tree: { mama: number; need: number; mine: number; got: boolean } | null;
  guests: { id: string; name: string; claimToken: string | null }[];
  tournaments: { id: string; name: string; format: string; status: "setup" | "active" | "completed" | "paused"; createdAt: string }[];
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
  /** Live tournaments only: mats, teams and how far it is (Events hub). */
  progress?: { mats: number; teams: number; played: number; total: number; stage: "poules" | "knockout" | "bracket" | "finished" };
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
    /** Logger, crew owner or admin; not tournament / Americano games. */
    canEdit: boolean;
    /** Logged on the mat: mamas come from the throws and can't be edited. */
    onMat: boolean;
    rounds: number;
    loggedBy: string | null;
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
  teams: { label: string; finalRank: number | null; playerNames: string[]; playerIds: string[] }[];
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
  /** v2 profile (design: Me): head-to-heads, nemesis/victim, partner, vs the viewer. */
  extras: ProfileExtras | null;
  /** The 21 badges in the shared crew: got / total, points and rank. With scope=all: over all crews, `perCrew` (points count per crew, so 0). */
  badges: { got: number; total: number; points: number; rank: number; perCrew?: boolean } | null;
  /** Own profile with scope=all (design: Me → Overall): summed over all crews, Elo per crew. */
  overall?: ProfileOverall | null;
  /** Own profile only: the next Christmas edition and the editions you can watch. */
  wrapped: { next: (WrappedRef & { opensAt: string }) | null; open: WrappedRef[] } | null;
};

export type CrewElo = { crewId: string; name: string; elo: number; rank: number; ranked: number; games: number; eloMonth: number };
export type ProfileOverall = {
  crews: number;
  games: number;
  wins: number;
  losses: number;
  winPct: number;
  mama: number;
  bestWinStreak: number;
  streak: { kind: "W" | "L"; n: number } | null;
  eloByCrew: CrewElo[];
};
export type Rival = { userId: string; name: string; w: number; l: number; n: number; last5: ("W" | "L")[]; mamaMe: number; mamaThem: number };
export type ProfileExtras = {
  rivals: Rival[];
  nemesis: Rival | null;
  victim: Rival | null;
  bestPartner: { userId: string; name: string; w: number; l: number } | null;
  vsViewer: { w: number; l: number; together: { w: number; l: number } } | null;
  since: string | null;
  eloMonth: number;
};

export type BadgeTier = "common" | "rare" | "epic" | "legendary" | "mythic" | "christmas" | "shame";
export type BadgeCat = "streak" | "days" | "form" | "games" | "mama" | "social" | "shame" | "xmas" | "card";
/** Christmas card (badges v2.1): 5 challenges + Christmas Star, 1 Dec – 6 Jan (lib/badge-rules.ts). */
export type XmasCard = {
  year: number;
  rows: { id: "snowball" | "reindeer-sleigh" | "deck-the-tree" | "mistletoe" | "three-kings"; have: number; need: number; got: boolean; at: string | null }[];
  star: { have: number; got: boolean; at: string | null };
  snowDay: number;
  snowWins: number;
  mistletoeWith: string | null;
  crewMama: number;
  myMama: number;
  kingsFrom: string;
  /** True while the season runs. */
  open: boolean;
  daysLeft: number;
  /** Three Kings opens on 1 Jan. */
  kingsOpen: boolean;
};
export type Badge = { id: string; cat: BadgeCat; tier: BadgeTier; name: string; desc: string; have: number; need: number; got: boolean; rarity: number; at: string | null };
/** GET /api/v1/crews/{id}/badges */
export type CrewBadges = {
  crew: { id: string; name: string };
  badges: Badge[];
  got: number;
  total: number;
  points: number;
  rank: number;
  board: { userId: string; name: string; points: number; got: number; best: string | null; me: boolean }[];
  card: XmasCard | null;
};

/** GET /api/v1/me/badges — your badges over all your crews. */
export type MyBadges = { badges: Badge[]; got: number; total: number; points: number; crews: number; card: XmasCard | null };

export type WrappedEdition = "year" | "xmas";
export type WrappedRef = { edition: WrappedEdition; year: number };
export type WrappedV2 = {
  edition: WrappedEdition;
  year: number;
  crewName: string;
  name: string;
  games: number;
  nights: number;
  everyDays: number;
  buckets: { key: string; n: number }[];
  busiest: { key: string; n: number } | null;
  wins: number;
  winPct: number;
  elo: { start: number; end: number; peak: number; peakAt: string | null; curve: number[] };
  mamas: number;
  bestMamaNight: { night: string; n: number } | null;
  mamaRank: number;
  partner: { name: string; games: number; wins: number; winPct: number; mamas: number } | null;
  nemesis: { name: string; n: number } | null;
  victim: { name: string; n: number } | null;
  streak: { n: number; from: string; to: string } | null;
  badges: { n: number; rarest: { name: string; rarity: number } | null; icons: string[] };
  rank: number;
  of: number;
  above: string[];
  podium: { name: string; rank: number; me: boolean }[];
};
/** GET /api/v1/wrapped */
export type WrappedV2Resp =
  | { ready: true; data: WrappedV2 }
  | { ready: false; reason: "not_open"; opensAt: string }
  | { ready: false; reason: "few_games"; games: number; need: number };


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
  bracket: "winners" | "losers" | "grand_final" | "round_robin" | "poule" | "third_place";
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
  status: "setup" | "active" | "completed" | "paused";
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
