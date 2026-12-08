import { Hono, type Context } from 'hono';
import type { ContentfulStatusCode } from 'hono/utils/http-status';
import { context, reddit, redis } from '@devvit/web/server';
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
  type Viewer,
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
): Promise<{ date: string; body: Record<string, unknown> }> {
  let body: Record<string, unknown> = {};
  try {
    const j: unknown = await c.req.json();
    if (j && typeof j === 'object') body = j as Record<string, unknown>;
  } catch {
    // empty or invalid body: fall back to the post's case
  }
  return { date: validDate(body.date, now) ? body.date : caseDate(now), body };
}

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
    const cf = caseForDate(date);
    const viewer = await getViewer();
    const play = viewer ? await loadPlay(date, viewer.userId) : emptyPlay();
    const state = toState(cf, play);
    const closed = play.finishedAt !== null;
    return c.json<TodayResponse>({
      status: 'ok',
      serverTime: new Date(now).toISOString(),
      case: publicCase(date),
      state,
      reveal: closed ? reveal(cf) : null,
      summary: closed ? await summary(date, viewer?.userId ?? null) : null,
      username: viewer?.username ?? null,
      stats: viewer ? await readStats(viewer.userId, dateKey(now)) : null,
      closedCount: await closedCount(date),
      nextCaseAt: nextCaseAt(now),
    });
  })
);

/** Starts the player's clock. Safe to call more than once. */
api.post(
  '/case/start',
  handle(async (c) => {
    const now = Date.now();
    const { date } = await bodyDate(c, now);
    const viewer = await requireViewer();
    const cf = caseForDate(date);
    let play = await loadPlay(date, viewer.userId);
    if (!play.startedAt) {
      play = start(play, now);
      await savePlay(date, viewer.userId, play);
    }
    return c.json<StateResponse>({ status: 'ok', state: toState(cf, play) });
  })
);

api.post(
  '/case/hint',
  handle(async (c) => {
    const now = Date.now();
    const { date } = await bodyDate(c, now);
    const viewer = await requireViewer();
    const cf = caseForDate(date);
    const play = await withLock(K.play(date, viewer.userId), async () => {
      const next = unlock(cf, await loadPlay(date, viewer.userId), now);
      await savePlay(date, viewer.userId, next);
      return next;
    });
    return c.json<StateResponse>({ status: 'ok', state: toState(cf, play) });
  })
);

async function finish(date: string, viewer: Viewer, now: number) {
  const cf = caseForDate(date);
  return {
    reveal: reveal(cf),
    summary: await summary(date, viewer.userId),
    stats: await readStats(viewer.userId, dateKey(now)),
  };
}

api.post(
  '/case/accuse',
  handle(async (c) => {
    const now = Date.now();
    const { date, body } = await bodyDate(c, now);
    const viewer = await requireViewer();
    if (typeof body.suspectId !== 'string')
      throw new AppError('BAD_REQUEST', 'Pick a suspect first');
    const suspectId = body.suspectId;
    const cf = caseForDate(date);
    const res = await withLock(K.play(date, viewer.userId), async () => {
      const r = accuse(cf, await loadPlay(date, viewer.userId), suspectId, now);
      await savePlay(date, viewer.userId, r.play);
      if (r.play.finishedAt) await recordFinish(date, viewer, r.play);
      return r;
    });
    const closed = res.play.finishedAt !== null;
    const extra = closed ? await finish(date, viewer, now) : null;
    return c.json<AccuseResponse>({
      status: 'ok',
      correct: res.correct,
      state: toState(cf, res.play),
      reveal: extra?.reveal ?? null,
      summary: extra?.summary ?? null,
      stats: extra?.stats ?? null,
    });
  })
);

/** Posts the spoiler-free result as a comment by the player. Once per case. */
api.post(
  '/case/share',
  handle(async (c) => {
    const now = Date.now();
    const { date } = await bodyDate(c, now);
    const viewer = await requireViewer();
    const cf = caseForDate(date);
    const play = await loadPlay(date, viewer.userId);
    if (!play.finishedAt)
      throw new AppError('BAD_REQUEST', 'Close the case before sharing');
    const postId = context.postId;
    if (!postId) throw new AppError('NOT_FOUND', 'No post to comment on');
    const guard = K.shared(date, viewer.userId);
    if (!(await redis.set(guard, '1', { nx: true })))
      throw new AppError('RATE_LIMITED', 'You already shared this case');
    try {
      const comment = await reddit.submitComment({
        id: postId,
        text: shareText(publicCase(date), toState(cf, play)),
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
