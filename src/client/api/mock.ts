/**
 * Development-only mock backend: same rules (shared/engine) and response
 * shapes as the server, with state in localStorage and a simulated crowd.
 *
 * URL options: ?date=2026-12-10 picks a day, ?case=3 picks case #3.
 */
import type {
  CaseSummary,
  LeaderRow,
  PlayerStats,
  TodayResponse,
} from '../../shared/api';
import {
  accuse,
  addDays,
  caseForDate,
  dateKey,
  emptyPlay,
  LAUNCH_DATE,
  nextCaseAt,
  publicCase,
  reveal,
  RuleError,
  scoreFor,
  secondsTaken,
  start,
  toState,
  unlock,
  type StoredPlay,
} from '../../shared/engine';
import { ApiError, type Api } from './http';

const params = new URLSearchParams(window.location.search);

export const mockDate = (): string => {
  const d = params.get('date');
  if (d && /^\d{4}-\d{2}-\d{2}$/.test(d)) return d;
  const n = Number(params.get('case'));
  if (n >= 1) return addDays(LAUNCH_DATE, n - 1);
  return dateKey(Date.now());
};

const KEY = (date: string) => `alibi-mock:play:${date}`;
const STATS = 'alibi-mock:stats';
const ME = 'you';

const load = (date: string): StoredPlay => {
  try {
    const raw = localStorage.getItem(KEY(date));
    return raw
      ? { ...emptyPlay(), ...(JSON.parse(raw) as StoredPlay) }
      : emptyPlay();
  } catch {
    return emptyPlay();
  }
};
const save = (date: string, p: StoredPlay) =>
  localStorage.setItem(KEY(date), JSON.stringify(p));

const readStats = (): PlayerStats => {
  try {
    const raw = localStorage.getItem(STATS);
    if (raw) return JSON.parse(raw) as PlayerStats;
  } catch {
    // ignore
  }
  return {
    played: 6,
    solved: 5,
    perfect: 2,
    streak: 4,
    maxStreak: 4,
    totalScore: 405,
  };
};

function finishStats(p: StoredPlay): PlayerStats {
  const s = readStats();
  const score = p.solved ? scoreFor(p.extrasUsed, p.wrong.length) : 0;
  const next: PlayerStats = {
    played: s.played + 1,
    solved: s.solved + (p.solved ? 1 : 0),
    perfect: s.perfect + (p.solved && !p.extrasUsed && !p.wrong.length ? 1 : 0),
    streak: p.solved ? s.streak + 1 : 0,
    maxStreak: Math.max(s.maxStreak, p.solved ? s.streak + 1 : 0),
    totalScore: s.totalScore + score,
  };
  localStorage.setItem(STATS, JSON.stringify(next));
  return next;
}

const NAMES = [
  'sherlock_holmes_ish',
  'MissMarbleCake',
  'poirot_mustache',
  'clue_less_42',
  'NancyDrewCrew',
  'gumshoe_gary',
  'red_herring_fan',
  'butler_did_it',
  'magnifying_glasshole',
  'case_cracker',
  'whodunnit_wendy',
  'alibi_ali',
  'noir_bird',
  'detective_pikachu_irl',
  'the_usual_suspect',
];

/** A believable crowd that's stable per day. */
function crowd(date: string): LeaderRow[] {
  let h = 0;
  for (const ch of date) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  const rnd = () => (h = (h * 1103515245 + 12345) >>> 0) / 2 ** 32;
  return NAMES.map((username) => {
    const r = rnd();
    const extrasUsed = r < 0.22 ? 0 : r < 0.55 ? 1 : r < 0.82 ? 2 : 3;
    const wrong = rnd() < 0.7 ? 0 : rnd() < 0.7 ? 1 : 2;
    return {
      rank: 0,
      username,
      score: scoreFor(extrasUsed, wrong),
      seconds: Math.round(70 + rnd() * 360 - (3 - extrasUsed) * 10),
      extrasUsed,
      wrong,
    };
  });
}

function summaryFor(date: string, p: StoredPlay): CaseSummary {
  const rows = crowd(date);
  let me: LeaderRow | null = null;
  if (p.finishedAt && p.solved) {
    me = {
      rank: 0,
      username: ME,
      score: scoreFor(p.extrasUsed, p.wrong.length),
      seconds: secondsTaken(p),
      extrasUsed: p.extrasUsed,
      wrong: p.wrong.length,
    };
    rows.push(me);
  }
  rows.sort((a, b) => b.score - a.score || a.seconds - b.seconds);
  rows.forEach((r, i) => (r.rank = i + 1));
  const byHints = [0, 0, 0, 0];
  rows.forEach((r) => byHints[r.extrasUsed]!++);
  const failed = 3 + (p.finishedAt && !p.solved ? 1 : 0);
  return {
    players: rows.length + failed,
    solved: rows.length,
    failed,
    byHints,
    top: rows.slice(0, 10),
    me,
  };
}

const wait = <T>(v: T, ms = 220) =>
  new Promise<T>((r) => setTimeout(() => r(v), ms));

const wrapRule = <T>(fn: () => T): T => {
  try {
    return fn();
  } catch (e) {
    if (e instanceof RuleError) throw new ApiError(e.message, e.code, 400);
    throw e;
  }
};

export const mockApi: Api = {
  async today() {
    const date = mockDate();
    const cf = caseForDate(date);
    const p = load(date);
    const closed = p.finishedAt !== null;
    const res: TodayResponse = {
      status: 'ok',
      serverTime: new Date().toISOString(),
      case: publicCase(date),
      state: toState(cf, p),
      reveal: closed ? reveal(cf) : null,
      summary: closed ? summaryFor(date, p) : null,
      username: ME,
      stats: readStats(),
      closedCount: summaryFor(date, p).players,
      nextCaseAt: nextCaseAt(Date.now()),
    };
    return wait(res, 350);
  },
  async start() {
    const date = mockDate();
    const p = start(load(date), Date.now());
    save(date, p);
    return wait({ status: 'ok', state: toState(caseForDate(date), p) });
  },
  async hint() {
    const date = mockDate();
    const cf = caseForDate(date);
    const p = wrapRule(() => unlock(cf, load(date), Date.now()));
    save(date, p);
    return wait({ status: 'ok', state: toState(cf, p) }, 450);
  },
  async accuse(suspectId) {
    const date = mockDate();
    const cf = caseForDate(date);
    const r = wrapRule(() => accuse(cf, load(date), suspectId, Date.now()));
    save(date, r.play);
    const closed = r.play.finishedAt !== null;
    return wait(
      {
        status: 'ok',
        correct: r.correct,
        state: toState(cf, r.play),
        reveal: closed ? reveal(cf) : null,
        summary: closed ? summaryFor(date, r.play) : null,
        stats: closed ? finishStats(r.play) : null,
      },
      700
    );
  },
  async share() {
    return wait({ status: 'ok', permalink: null }, 500);
  },
};

/** Dev panel helpers. */
export function resetMockDay(): void {
  localStorage.removeItem(KEY(mockDate()));
}
