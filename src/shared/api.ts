/**
 * Alibi API contract, shared by server, client and the client's mock.
 * The client never receives the solution or the text of locked clues until
 * the case is closed for that player.
 */
import type { Mode, Scene, Suspect } from './case';

export interface PublicCase {
  caseId: string;
  mode: Mode;
  /** Case #N, counting from launch day. */
  number: number;
  /** UTC date key, YYYY-MM-DD. */
  date: string;
  title: string;
  story: string;
  item: string;
  itemEmoji: string;
  scene: Scene;
  suspects: readonly Suspect[];
  crimeSpot: number;
  startClueCount: number;
  extraClueCount: number;
}

export type CaseStatus = 'new' | 'playing' | 'solved' | 'failed';

export interface PlayerState {
  status: CaseStatus;
  /** Clue sentences the player can see: starting clues, then bought hints. */
  clues: string[];
  extrasUsed: number;
  /** Suspect ids accused wrongly, in order. */
  wrong: string[];
  startedAt: string | null;
  finishedAt: string | null;
  score: number | null;
}

export interface Reveal {
  thiefId: string;
  /** seating[spot] = suspect id */
  seating: readonly string[];
  explanation: string;
  /** Every clue, so players can see the hints they skipped. */
  allClues: string[];
}

export interface PlayerStats {
  played: number;
  solved: number;
  perfect: number;
  streak: number;
  maxStreak: number;
  totalScore: number;
}

export interface LeaderRow {
  rank: number;
  username: string;
  score: number;
  seconds: number;
  extrasUsed: number;
  wrong: number;
}

export interface CaseSummary {
  players: number;
  solved: number;
  failed: number;
  /** Solvers by hints used: index 0 = no hints. */
  byHints: number[];
  top: LeaderRow[];
  me: LeaderRow | null;
}

export interface TodayResponse {
  status: 'ok';
  serverTime: string;
  case: PublicCase;
  state: PlayerState;
  reveal: Reveal | null;
  summary: CaseSummary | null;
  username: string | null;
  stats: PlayerStats | null;
  /** Players who have closed today's case so far. */
  closedCount: number;
  /** When the next case opens (UTC midnight). */
  nextCaseAt: string;
  /** Status of each mode of today's case, for the mode picker. */
  modes: Record<Mode, CaseStatus>;
}

export interface StateResponse {
  status: 'ok';
  state: PlayerState;
}

export interface AccuseRequest {
  suspectId: string;
}

export interface AccuseResponse {
  status: 'ok';
  correct: boolean;
  state: PlayerState;
  reveal: Reveal | null;
  summary: CaseSummary | null;
  stats: PlayerStats | null;
}

export interface ShareResponse {
  status: 'ok';
  permalink: string | null;
}

export type ErrorCode =
  | 'UNAUTHENTICATED'
  | 'BAD_REQUEST'
  | 'NOT_FOUND'
  | 'CASE_CLOSED'
  | 'NO_MORE_CLUES'
  | 'RATE_LIMITED'
  | 'FEATURE_DISABLED'
  | 'INTERNAL';

export interface ApiErrorBody {
  status: 'error';
  code: ErrorCode;
  message: string;
}
