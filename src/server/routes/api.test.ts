import { expect } from 'vitest';
import { createDevvitTest } from '@devvit/test/server/vitest';
import type {
  AccuseResponse,
  ApiErrorBody,
  StateResponse,
  TodayResponse,
} from '../../shared/api';
import { caseForDate, dateKey, thiefId } from '../../shared/engine';
import { api } from './api';

const test = createDevvitTest({ settings: { autoPost: true } });

const json = async <T>(r: Response): Promise<T> => (await r.json()) as T;
const post = (path: string, body: unknown = {}) =>
  api.request(path, {
    method: 'POST',
    body: JSON.stringify(body),
    headers: { 'Content-Type': 'application/json' },
  });

test('a full case: open, hint, wrong guess, solve, leaderboard, no early leaks', async () => {
  const today = await json<TodayResponse>(await api.request('/case/today'));
  expect(today.status).toBe('ok');
  expect(today.state.status).toBe('new');
  expect(today.reveal).toBeNull();
  const cf = caseForDate(dateKey(Date.now()));
  expect(today.state.clues).toHaveLength(cf.startClues.length);
  // the answer is nowhere in the response before the case closes
  expect(JSON.stringify(today)).not.toContain('"seating"');

  const started = await json<StateResponse>(await post('/case/start'));
  expect(started.state.status).toBe('playing');

  const hinted = await json<StateResponse>(await post('/case/hint'));
  expect(hinted.state.clues).toHaveLength(cf.startClues.length + 1);

  const thief = thiefId(cf);
  const innocent = cf.suspects.find((s) => s.id !== thief)!.id;
  const miss = await json<AccuseResponse>(
    await post('/case/accuse', { suspectId: innocent })
  );
  expect(miss.correct).toBe(false);
  expect(miss.reveal).toBeNull();

  const again = await post('/case/accuse', { suspectId: innocent });
  expect(again.status).toBe(400);

  const hit = await json<AccuseResponse>(
    await post('/case/accuse', { suspectId: thief })
  );
  expect(hit.correct).toBe(true);
  expect(hit.state.status).toBe('solved');
  expect(hit.state.score).toBe(55);
  expect(hit.reveal?.thiefId).toBe(thief);
  expect(hit.summary?.solved).toBe(1);
  expect(hit.summary?.byHints[1]).toBe(1);
  expect(hit.summary?.top[0]?.score).toBe(55);
  expect(hit.stats?.solved).toBe(1);
  expect(hit.stats?.streak).toBe(1);

  const closed = await post('/case/accuse', { suspectId: thief });
  expect(closed.status).toBe(400);
  expect((await json<ApiErrorBody>(closed)).code).toBe('CASE_CLOSED');

  const after = await json<TodayResponse>(await api.request('/case/today'));
  expect(after.state.status).toBe('solved');
  expect(after.reveal?.allClues).toHaveLength(
    cf.startClues.length + cf.extraClues.length
  );
  expect(after.closedCount).toBe(1);
});

test('rejects bad accusations', async () => {
  const r = await post('/case/accuse', { suspectId: 'nobody' });
  expect(r.status).toBe(400);
  const r2 = await post('/case/accuse', {});
  expect(r2.status).toBe(400);
});

test('a case opened before midnight is still the one you finish after midnight', async () => {
  const realNow = Date.now;
  try {
    // 23:59 UTC on day 1: open case #1
    Date.now = () => Date.parse('2026-12-08T23:59:00Z');
    const t = await json<TodayResponse>(await api.request('/case/today'));
    expect(t.case.number).toBe(1);
    await post('/case/start', { date: t.case.date });

    // 00:01 UTC on day 2: accuse in case #1, not today's case #2
    Date.now = () => Date.parse('2026-12-09T00:01:00Z');
    const cf1 = caseForDate('2026-12-08');
    const r = await json<AccuseResponse>(
      await post('/case/accuse', {
        date: '2026-12-08',
        suspectId: thiefId(cf1),
      })
    );
    expect(r.correct).toBe(true);
    const today = await json<TodayResponse>(await api.request('/case/today'));
    expect(today.case.number).toBe(2);
    expect(today.state.status).toBe('new');

    // future dates are ignored (falls back to today's case)
    const cf2 = caseForDate('2026-12-09');
    const f = await json<AccuseResponse>(
      await post('/case/accuse', {
        date: '2026-12-25',
        suspectId: thiefId(cf2),
      })
    );
    expect(f.correct).toBe(true);
  } finally {
    Date.now = realNow;
  }
});

test('easy and hard are separate cases with separate progress', async () => {
  const easy = await json<TodayResponse>(await api.request('/case/today'));
  const hard = await json<TodayResponse>(
    await api.request('/case/today?mode=hard')
  );
  expect(easy.case.suspects).toHaveLength(5);
  expect(hard.case.suspects).toHaveLength(6);
  expect(hard.case.mode).toBe('hard');
  const date = hard.case.date;
  const hcf = caseForDate(date, 'hard');
  const r = await json<AccuseResponse>(
    await post('/case/accuse', { date, mode: 'hard', suspectId: thiefId(hcf) })
  );
  expect(r.correct).toBe(true);
  expect(r.summary?.solved).toBe(1);
  const after = await json<TodayResponse>(await api.request('/case/today'));
  expect(after.state.status).toBe('new');
  expect(after.modes).toEqual({ easy: 'new', hard: 'solved' });
  expect(after.closedCount).toBe(0);
});
