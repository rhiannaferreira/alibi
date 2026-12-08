import { context, reddit, redis } from '@devvit/web/server';
import type {
  CaseSummary,
  ErrorCode,
  LeaderRow,
  PlayerStats,
} from '../../shared/api';
import {
  addDays,
  emptyPlay,
  scoreFor,
  secondsTaken,
  type StoredPlay,
} from '../../shared/engine';

export class AppError extends Error {
  constructor(
    readonly code: ErrorCode,
    message: string,
    readonly httpStatus = code === 'UNAUTHENTICATED'
      ? 401
      : code === 'NOT_FOUND'
        ? 404
        : code === 'INTERNAL'
          ? 500
          : code === 'RATE_LIMITED'
            ? 429
            : 400
  ) {
    super(message);
  }
}

export interface Viewer {
  userId: string;
  username: string;
}

export const K = {
  play: (date: string, uid: string) => `alibi:play:${date}:${uid}`,
  board: (date: string) => `alibi:board:${date}`,
  day: (date: string) => `alibi:day:${date}`,
  player: (uid: string) => `alibi:player:${uid}`,
  names: 'alibi:names',
  post: (date: string) => `alibi:post:${date}`,
  pin: (postId: string) => `alibi:pin:${postId}`,
  shared: (date: string, uid: string) => `alibi:shared:${date}:${uid}`,
};

export async function getViewer(): Promise<Viewer | null> {
  const { userId } = context;
  if (!userId) return null;
  let username = context.username;
  if (!username) {
    try {
      username = await reddit.getCurrentUsername();
    } catch {
      username = undefined;
    }
  }
  return { userId, username: username ?? 'detective' };
}

export async function requireViewer(): Promise<Viewer> {
  const v = await getViewer();
  if (!v) throw new AppError('UNAUTHENTICATED', 'Log in to Reddit to play');
  return v;
}

export async function loadPlay(date: string, uid: string): Promise<StoredPlay> {
  const raw = await redis.get(K.play(date, uid));
  if (!raw) return emptyPlay();
  try {
    return { ...emptyPlay(), ...(JSON.parse(raw) as Partial<StoredPlay>) };
  } catch {
    return emptyPlay();
  }
}

export async function savePlay(
  date: string,
  uid: string,
  p: StoredPlay
): Promise<void> {
  await redis.set(K.play(date, uid), JSON.stringify(p));
}

/**
 * Leaderboard order: higher score first, then faster. Packed into one ZSET
 * score: score * 1e6 - seconds (seconds are capped below 1e6).
 */
const packed = (score: number, seconds: number) =>
  score * 1_000_000 - Math.min(seconds, 999_999);

/** Called once, when a player's case closes. */
export async function recordFinish(
  /** Storage key for the case: the date, plus ":hard" for Hard mode. */
  ck: string,
  date: string,
  viewer: Viewer,
  p: StoredPlay
): Promise<void> {
  const secs = secondsTaken(p);
  const score = p.solved ? scoreFor(p.extrasUsed, p.wrong.length) : 0;
  await redis.hSet(K.names, { [viewer.userId]: viewer.username });
  await redis.hIncrBy(K.day(ck), 'players', 1);
  if (p.solved) {
    await redis.hIncrBy(K.day(ck), 'solved', 1);
    await redis.hIncrBy(K.day(ck), `hints${p.extrasUsed}`, 1);
    await redis.zAdd(K.board(ck), {
      member: viewer.userId,
      score: packed(score, secs),
    });
    await redis.hSet(K.play(ck, viewer.userId) + ':meta', {
      score: String(score),
      seconds: String(secs),
      extrasUsed: String(p.extrasUsed),
      wrong: String(p.wrong.length),
    });
  } else {
    await redis.hIncrBy(K.day(ck), 'failed', 1);
  }

  // stats + streak (a streak counts consecutive days with a solved case)
  const pk = K.player(viewer.userId);
  await redis.hIncrBy(pk, 'played', 1);
  await redis.hIncrBy(pk, 'totalScore', score);
  if (p.solved) {
    await redis.hIncrBy(pk, 'solved', 1);
    if (p.extrasUsed === 0 && p.wrong.length === 0)
      await redis.hIncrBy(pk, 'perfect', 1);
    const [last, cur, max] = await redis.hMGet(pk, [
      'lastSolved',
      'streak',
      'maxStreak',
    ]);
    // Solving both modes on one day counts once.
    const streak =
      last === date
        ? Number(cur ?? 1)
        : last === addDays(date, -1)
          ? Number(cur ?? 0) + 1
          : 1;
    await redis.hSet(pk, {
      lastSolved: date,
      streak: String(streak),
      maxStreak: String(Math.max(streak, Number(max ?? 0))),
    });
  }
}

export async function readStats(
  uid: string,
  today: string
): Promise<PlayerStats> {
  const [played, solved, perfect, streak, maxStreak, totalScore, last] =
    await redis.hMGet(K.player(uid), [
      'played',
      'solved',
      'perfect',
      'streak',
      'maxStreak',
      'totalScore',
      'lastSolved',
    ]);
  const alive = last === today || last === addDays(today, -1);
  return {
    played: Number(played ?? 0),
    solved: Number(solved ?? 0),
    perfect: Number(perfect ?? 0),
    streak: alive ? Number(streak ?? 0) : 0,
    maxStreak: Number(maxStreak ?? 0),
    totalScore: Number(totalScore ?? 0),
  };
}

export async function closedCount(date: string): Promise<number> {
  return Number((await redis.hGet(K.day(date), 'players')) ?? 0);
}

const BOARD_SIZE = 10;

async function rowFor(
  date: string,
  uid: string,
  rank: number,
  names: Record<string, string>
): Promise<LeaderRow> {
  const meta = await redis.hGetAll(K.play(date, uid) + ':meta');
  return {
    rank,
    username: names[uid] ?? 'detective',
    score: Number(meta.score ?? 0),
    seconds: Number(meta.seconds ?? 0),
    extrasUsed: Number(meta.extrasUsed ?? 0),
    wrong: Number(meta.wrong ?? 0),
  };
}

export async function summary(
  date: string,
  viewerId: string | null
): Promise<CaseSummary> {
  const day = await redis.hGetAll(K.day(date));
  const members = await redis.zRange(K.board(date), 0, BOARD_SIZE - 1, {
    by: 'rank',
    reverse: true,
  });
  const ids = [
    ...members.map((m) => m.member),
    ...(viewerId ? [viewerId] : []),
  ];
  const nameList = ids.length ? await redis.hMGet(K.names, ids) : [];
  const names: Record<string, string> = {};
  ids.forEach((id, i) => {
    const n = nameList[i];
    if (n) names[id] = n;
  });
  const top = await Promise.all(
    members.map((m, i) => rowFor(date, m.member, i + 1, names))
  );
  let me: LeaderRow | null =
    top.find((_, i) => members[i]?.member === viewerId) ?? null;
  if (!me && viewerId) {
    const s = await redis.zScore(K.board(date), viewerId);
    if (s !== undefined && s !== null) {
      const better = await redis.zRange(K.board(date), s + 0.5, 1e15, {
        by: 'score',
      });
      me = await rowFor(date, viewerId, better.length + 1, names);
    }
  }
  return {
    players: Number(day.players ?? 0),
    solved: Number(day.solved ?? 0),
    failed: Number(day.failed ?? 0),
    byHints: [0, 1, 2, 3].map((h) => Number(day[`hints${h}`] ?? 0)),
    top,
    me,
  };
}
