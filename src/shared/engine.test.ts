import { describe, expect, it } from 'vitest';
import { CASES } from './cases';
import {
  accuse,
  caseForDate,
  dayNumber,
  emptyPlay,
  publicCase,
  scoreFor,
  shareText,
  thiefId,
  toState,
  unlock,
} from './engine';

const c = CASES[0]!;
const innocent = c.suspects.find((s) => s.id !== thiefId(c))!.id;

describe('engine', () => {
  it('numbers days from launch and cycles cases', () => {
    expect(dayNumber('2026-12-08')).toBe(1);
    expect(dayNumber('2026-12-09')).toBe(2);
    expect(caseForDate('2026-12-08').id).toBe(CASES[0]!.id);
    expect(caseForDate('2026-12-09').id).toBe(CASES[1]!.id);
  });

  it('never leaks the answer or locked clues', () => {
    const pc = JSON.stringify(publicCase('2026-12-08'));
    expect(pc).not.toContain('seating');
    expect(pc).not.toContain('extraClues');
    const st = toState(c, emptyPlay());
    expect(st.clues).toHaveLength(c.startClues.length);
  });

  it('scores hints and wrong guesses', () => {
    let p = unlock(c, emptyPlay(), 1000);
    expect(toState(c, p).clues).toHaveLength(c.startClues.length + 1);
    let r = accuse(c, p, innocent, 2000);
    expect(r.correct).toBe(false);
    p = r.play;
    r = accuse(c, p, thiefId(c), 61_000);
    expect(r.correct).toBe(true);
    const st = toState(c, r.play);
    expect(st.status).toBe('solved');
    expect(st.score).toBe(scoreFor(1, 1));
    expect(st.score).toBe(55);
    const text = shareText(publicCase('2026-12-08'), st);
    expect(text).toContain('55 pts');
    expect(text).toContain('1:00');
    for (const s of c.suspects) expect(text).not.toContain(s.name);
  });

  it('closes the case after three wrong accusations', () => {
    let p = emptyPlay();
    const wrongs = c.suspects.filter((s) => s.id !== thiefId(c)).slice(0, 3);
    for (const s of wrongs) p = accuse(c, p, s.id, 5).play;
    expect(toState(c, p).status).toBe('failed');
    expect(toState(c, p).score).toBe(0);
    expect(() => accuse(c, p, thiefId(c), 6)).toThrow();
  });
});
