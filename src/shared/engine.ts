/**
 * Game rules shared by the server and the client's mock, so both score the
 * same way. Pure functions only: storage lives elsewhere.
 */
import type { CaseFile, Mode } from './case';
import { CASES, HARD_CASES } from './cases';
import { clueText } from './clueText';
import type { PlayerState, PublicCase, Reveal } from './api';

/** Case #1 is this UTC day. */
export const LAUNCH_DATE = '2026-12-08';

export const SCORE_MAX = 100;
export const HINT_COST = 20;
export const WRONG_COST = 25;
/** The third wrong accusation closes the case. */
export const MAX_WRONG = 3;
export const SCORE_MIN_SOLVED = 10;

const DAY = 86_400_000;

export const dateKey = (ms: number): string =>
  new Date(ms).toISOString().slice(0, 10);

export const isDateKey = (s: string): boolean =>
  /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(Date.parse(`${s}T00:00:00Z`));

export const dayNumber = (date: string): number =>
  Math.round(
    (Date.parse(`${date}T00:00:00Z`) - Date.parse(`${LAUNCH_DATE}T00:00:00Z`)) /
      DAY
  ) + 1;

export const addDays = (date: string, n: number): string =>
  dateKey(Date.parse(`${date}T00:00:00Z`) + n * DAY);

export const nextCaseAt = (now: number): string =>
  new Date(Math.floor(now / DAY) * DAY + DAY).toISOString();

export const isMode = (m: unknown): m is Mode => m === 'easy' || m === 'hard';

export function caseForDate(date: string, mode: Mode = 'easy'): CaseFile {
  const list = mode === 'hard' ? HARD_CASES : CASES;
  const n = dayNumber(date);
  const i = (((n - 1) % list.length) + list.length) % list.length;
  return list[i]!;
}

export function publicCase(date: string, mode: Mode = 'easy'): PublicCase {
  const c = caseForDate(date, mode);
  return {
    caseId: `${date}:${c.id}`,
    mode,
    number: dayNumber(date),
    date,
    title: c.title,
    story: c.story,
    item: c.item,
    itemEmoji: c.itemEmoji,
    scene: c.scene,
    suspects: c.suspects,
    crimeSpot: c.crimeSpot,
    startClueCount: c.startClues.length,
    extraClueCount: c.extraClues.length,
  };
}

export const thiefId = (c: CaseFile): string => c.seating[c.crimeSpot]!;

export function reveal(c: CaseFile): Reveal {
  return {
    thiefId: thiefId(c),
    seating: c.seating,
    explanation: c.explanation,
    allClues: [...c.startClues, ...c.extraClues].map((cl) => clueText(c, cl)),
  };
}

/** Stored per player per case. */
export interface StoredPlay {
  extrasUsed: number;
  wrong: string[];
  startedAt: number | null;
  finishedAt: number | null;
  solved: boolean;
}

export const emptyPlay = (): StoredPlay => ({
  extrasUsed: 0,
  wrong: [],
  startedAt: null,
  finishedAt: null,
  solved: false,
});

export const scoreFor = (extrasUsed: number, wrong: number): number =>
  Math.max(
    SCORE_MIN_SOLVED,
    SCORE_MAX - extrasUsed * HINT_COST - wrong * WRONG_COST
  );

export function toState(c: CaseFile, p: StoredPlay): PlayerState {
  const visible = [...c.startClues, ...c.extraClues.slice(0, p.extrasUsed)];
  const status = p.finishedAt
    ? p.solved
      ? 'solved'
      : 'failed'
    : p.startedAt
      ? 'playing'
      : 'new';
  return {
    status,
    clues: visible.map((cl) => clueText(c, cl)),
    extrasUsed: p.extrasUsed,
    wrong: [...p.wrong],
    startedAt: p.startedAt ? new Date(p.startedAt).toISOString() : null,
    finishedAt: p.finishedAt ? new Date(p.finishedAt).toISOString() : null,
    score: p.finishedAt
      ? p.solved
        ? scoreFor(p.extrasUsed, p.wrong.length)
        : 0
      : null,
  };
}

export class RuleError extends Error {
  constructor(
    readonly code: 'CASE_CLOSED' | 'NO_MORE_CLUES' | 'BAD_REQUEST',
    message: string
  ) {
    super(message);
  }
}

export function start(p: StoredPlay, now: number): StoredPlay {
  return p.startedAt ? p : { ...p, startedAt: now };
}

export function unlock(c: CaseFile, p: StoredPlay, now: number): StoredPlay {
  if (p.finishedAt) throw new RuleError('CASE_CLOSED', 'This case is closed');
  if (p.extrasUsed >= c.extraClues.length)
    throw new RuleError('NO_MORE_CLUES', 'No more clues for this case');
  return { ...start(p, now), extrasUsed: p.extrasUsed + 1 };
}

export function accuse(
  c: CaseFile,
  p: StoredPlay,
  suspectId: string,
  now: number
): { play: StoredPlay; correct: boolean } {
  if (p.finishedAt) throw new RuleError('CASE_CLOSED', 'This case is closed');
  if (!c.suspects.some((s) => s.id === suspectId))
    throw new RuleError('BAD_REQUEST', 'Unknown suspect');
  if (p.wrong.includes(suspectId))
    throw new RuleError('BAD_REQUEST', 'You already cleared that suspect');
  const base = start(p, now);
  if (suspectId === thiefId(c))
    return { play: { ...base, solved: true, finishedAt: now }, correct: true };
  const wrong = [...base.wrong, suspectId];
  return {
    play: {
      ...base,
      wrong,
      finishedAt: wrong.length >= MAX_WRONG ? now : null,
    },
    correct: false,
  };
}

export const secondsTaken = (p: StoredPlay): number =>
  p.startedAt && p.finishedAt
    ? Math.max(1, Math.round((p.finishedAt - p.startedAt) / 1000))
    : 0;

export const rankTitle = (score: number, solved: boolean): string =>
  !solved
    ? 'Case gone cold'
    : score >= 100
      ? 'Master Detective'
      : score >= 80
        ? 'Sharp Sleuth'
        : score >= 55
          ? 'Gumshoe'
          : 'Rookie on the Beat';

export const formatSeconds = (s: number): string =>
  `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;

/** Spoiler-free share text: clues, hints, misses, score and time. */
export function shareText(
  pc: Pick<PublicCase, 'number' | 'startClueCount' | 'extraClueCount' | 'mode'>,
  state: PlayerState
): string {
  const solved = state.status === 'solved';
  const clues =
    '🟩'.repeat(pc.startClueCount) +
    '🟨'.repeat(state.extrasUsed) +
    '⬜'.repeat(pc.extraClueCount - state.extrasUsed);
  const misses = state.wrong.length
    ? ` ${'❌'.repeat(state.wrong.length)}`
    : '';
  const secs =
    state.startedAt && state.finishedAt
      ? Math.max(
          1,
          Math.round(
            (Date.parse(state.finishedAt) - Date.parse(state.startedAt)) / 1000
          )
        )
      : 0;
  const tag = `Alibi #${pc.number}${pc.mode === 'hard' ? ' (Hard)' : ''}`;
  const head = solved
    ? `🕵️ ${tag}: cracked it! ${state.score} pts`
    : `🕵️ ${tag}: the case went cold`;
  const hints =
    state.extrasUsed === 0
      ? 'no hints'
      : `${state.extrasUsed} hint${state.extrasUsed === 1 ? '' : 's'}`;
  return `${head}\n${clues}${misses}\n${hints} · ⏱ ${formatSeconds(secs)} · ${rankTitle(state.score ?? 0, solved)}`;
}
