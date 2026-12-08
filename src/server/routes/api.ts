import { Hono, type Context } from 'hono';
import type { ContentfulStatusCode } from 'hono/utils/http-status';
import { context, reddit, redis } from '@devvit/web/server';
import type { Mode } from '../../shared/case';
import type {
  AccuseResponse,
  ApiErrorBody,
  ShareResponse,
  StateResponse,
  TodayResponse,
} from '../../shared/api';
import {
  accuse,
  caseForDate,
  dateKey,
  emptyPlay,
  isDateKey,
  isMode,
  LAUNCH_DATE,
  nextCaseAt,
  publicCase,
  reveal,
  RuleError,
  shareText,
  start,
  toState,
  unlock,
} from '../../shared/engine';
import { ensurePinnedComment } from '../core/posts';
import {
  AppError,
  closedCount,
  getViewer,
  K,
  loadPlay,
  readStats,
  recordFinish,
  requireViewer,
  savePlay,
  summary,
} from '../core/store';

export const api = new Hono();

const handle =
  (fn: (c: Context) => Promise<Response>) =>
  async (c: Context): Promise<Response> => {
    try {
      return await fn(c);
    } catch (e) {
      if (e instanceof AppError)
        return c.json<ApiErrorBody>(
          { status: 'error', code: e.code, message: e.message },
          e.httpStatus as ContentfulStatusCode
        );
      if (e instanceof RuleError)
        return c.json<ApiErrorBody>(
          { status: 'error', code: e.code, message: e.message },
          400
        );
      console.error(`Unhandled error on ${c.req.method} ${c.req.path}:`, e);
      return c.json<ApiErrorBody>(
        { status: 'error', code: 'INTERNAL', message: 'Something went wrong' },
        500
      );
    }
  };

/**
 * The case a request is about. Posts carry their date in postData so an old
 * post keeps showing its own case; otherwise it's today's (UTC).
 */
const validDate = (d: unknown, now: number): d is string =>
  typeof d === 'string' &&
  isDateKey(d) &&
  d >= LAUNCH_DATE &&
  d <= dateKey(now);

const caseDate = (now: number): string => {
  const d: unknown = context.postData?.date;
  return validDate(d, now) ? d : dateKey(now);
};

/**
 * POSTs name the case they're about, so a case opened at 23:59 UTC is still
 * the one you're accusing in at 00:01. Only today's or past cases are allowed.
 */
async function bodyDate(
  c: Context,
  now: number
): Promise<{ date: string; mode: Mode; body: Record<string, unknown> }> {
  let body: Record<string, unknown> = {};
  try {
    const j: unknown = await c.req.json();
    if (j && typeof j === 'object') body = j as Record<string, unknown>;
  } catch {
    // empty or invalid body: fall back to the post's case
  }
  return {
    date: validDate(body.date, now) ? body.date : caseDate(now),
    mode: isMode(body.mode) ? body.mode : 'easy',
    body,
  };
}

/** Redis key part for a case: the date, plus ":hard" for Hard mode. */
const caseKey = (date: string, mode: Mode): string =>
  mode === 'hard' ? `${date}:hard` : date;

/** One request at a time per player and case, so double taps can't double-count. */
async function withLock<T>(key: string, fn: () => Promise<T>): Promise<T> {
  const lock = `${key}:lock`;
  const ok = await redis.set(lock, '1', {
    nx: true,
    expiration: new Date(Date.now() + 10_000),
  });
  if (!ok) throw new AppError('RATE_LIMITED', 'Slow down, detective');
  try {
    return await fn();
  } finally {
    await redis.del(lock);
  }
}

api.get(
  '/case/today',
  handle(async (c) => {
    const now = Date.now();
    const date = caseDate(now);
    const q = c.req.query('mode');
    const mode: Mode = isMode(q) ? q : 'easy';
    const ck = caseKey(date, mode);
    const cf = caseForDate(date, mode);
    const viewer = await getViewer();
    const play = viewer ? await loadPlay(ck, viewer.userId) : emptyPlay();
    const other: Mode = mode === 'hard' ? 'easy' : 'hard';
    const otherPlay = viewer
      ? await loadPlay(caseKey(date, other), viewer.userId)
      : emptyPlay();
    const state = toState(cf, play);
    const closed = play.finishedAt !== null;
    return c.json<TodayResponse>({
      status: 'ok',
      serverTime: new Date(now).toISOString(),
      case: publicCase(date, mode),
      state,
      reveal: closed ? reveal(cf) : null,
      summary: closed ? await summary(ck, viewer?.userId ?? null) : null,
      username: viewer?.username ?? null,
      stats: viewer ? await readStats(viewer.userId, dateKey(now)) : null,
      closedCount: await closedCount(ck),
      nextCaseAt: nextCaseAt(now),
      modes: {
        [mode]: state.status,
        [other]: toState(caseForDate(date, other), otherPlay).status,
      } as TodayResponse['modes'],
    });
  })
);

/** Starts the player's clock. Safe to call more than once. */
api.post(
  '/case/start',
  handle(async (c) => {
    const now = Date.now();
    const { date, mode } = await bodyDate(c, now);
    const ck = caseKey(date, mode);
    const viewer = await requireViewer();
    const cf = caseForDate(date, mode);
    let play = await loadPlay(ck, viewer.userId);
    if (!play.startedAt) {
      play = start(play, now);
      await savePlay(ck, viewer.userId, play);
    }
    return c.json<StateResponse>({ status: 'ok', state: toState(cf, play) });
  })
);

api.post(
  '/case/hint',
  handle(async (c) => {
    const now = Date.now();
    const { date, mode } = await bodyDate(c, now);
    const ck = caseKey(date, mode);
    const viewer = await requireViewer();
    const cf = caseForDate(date, mode);
    const play = await withLock(K.play(ck, viewer.userId), async () => {
      const next = unlock(cf, await loadPlay(ck, viewer.userId), now);
      await savePlay(ck, viewer.userId, next);
      return next;
    });
    return c.json<StateResponse>({ status: 'ok', state: toState(cf, play) });
  })
);

api.post(
  '/case/accuse',
  handle(async (c) => {
    const now = Date.now();
    const { date, mode, body } = await bodyDate(c, now);
    const ck = caseKey(date, mode);
    const viewer = await requireViewer();
    if (typeof body.suspectId !== 'string')
      throw new AppError('BAD_REQUEST', 'Pick a suspect first');
    const suspectId = body.suspectId;
    const cf = caseForDate(date, mode);
    const res = await withLock(K.play(ck, viewer.userId), async () => {
      const r = accuse(cf, await loadPlay(ck, viewer.userId), suspectId, now);
      await savePlay(ck, viewer.userId, r.play);
      if (r.play.finishedAt) await recordFinish(ck, date, viewer, r.play);
      return r;
    });
    const closed = res.play.finishedAt !== null;
    return c.json<AccuseResponse>({
      status: 'ok',
      correct: res.correct,
      state: toState(cf, res.play),
      reveal: closed ? reveal(cf) : null,
      summary: closed ? await summary(ck, viewer.userId) : null,
      stats: closed ? await readStats(viewer.userId, dateKey(now)) : null,
    });
  })
);

/** Posts the spoiler-free result as a comment by the player. Once per case. */
api.post(
  '/case/share',
  handle(async (c) => {
    const now = Date.now();
    const { date, mode } = await bodyDate(c, now);
    const ck = caseKey(date, mode);
    const viewer = await requireViewer();
    const cf = caseForDate(date, mode);
    const play = await loadPlay(ck, viewer.userId);
    if (!play.finishedAt)
      throw new AppError('BAD_REQUEST', 'Close the case before sharing');
    const postId = context.postId;
    if (!postId || !postId.startsWith('t3_'))
      throw new AppError('NOT_FOUND', 'No post to comment on');
    const parentId = await ensurePinnedComment(postId as `t3_${string}`, date);
    if (!parentId) throw new AppError('RATE_LIMITED', 'Try again in a moment');
    const guard = K.shared(ck, viewer.userId);
    if (!(await redis.set(guard, '1', { nx: true })))
      throw new AppError('RATE_LIMITED', 'You already shared this case');
    try {
      const comment = await reddit.submitComment({
        id: parentId as `t1_${string}`,
        text: shareText(publicCase(date, mode), toState(cf, play)),
        runAs: 'USER',
      });
      let permalink: string | null = null;
      try {
        permalink = comment.permalink;
      } catch {
        permalink = null;
      }
      return c.json<ShareResponse>({ status: 'ok', permalink });
    } catch (e) {
      await redis.del(guard);
      console.error('share failed', e);
      throw new AppError(
        'FEATURE_DISABLED',
        'Reddit did not allow that comment'
      );
    }
  })
);
