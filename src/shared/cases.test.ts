import { describe, expect, it } from 'vitest';
import { CASES, HARD_CASES } from './cases';
import { clueText } from './clueText';
import { holds, solve } from './solver';

const ALL = [...CASES, ...HARD_CASES];

describe('every case', () => {
  it('has unique ids, one easy and one hard case per day', () => {
    expect(new Set(ALL.map((c) => c.id)).size).toBe(ALL.length);
    expect(CASES.length).toBeGreaterThanOrEqual(28);
    expect(HARD_CASES.length).toBe(CASES.length);
    for (const c of CASES) {
      expect(c.mode).toBe('easy');
      expect(c.suspects).toHaveLength(5);
    }
    for (const c of HARD_CASES) {
      expect(c.mode).toBe('hard');
      expect(c.suspects).toHaveLength(6);
    }
    for (const c of ALL)
      expect(new Set(c.seating)).toEqual(new Set(c.suspects.map((s) => s.id)));
  });

  it("a day's hard case has a different thief or seating than its easy case", () => {
    CASES.forEach((e, i) => {
      const h = HARD_CASES[i]!;
      expect(h.seating.join()).not.toBe(e.seating.join());
    });
  });

  for (const c of ALL) {
    describe(`${c.title} (${c.mode})`, () => {
      const n = c.suspects.length;
      const ctx = { suspects: c.suspects, crimeSpot: c.crimeSpot };
      const truth = c.suspects.map((s) => c.seating.indexOf(s.id));
      const thief = c.suspects.findIndex(
        (s) => s.id === c.seating[c.crimeSpot]
      );

      it('only states true facts', () => {
        for (const cl of [...c.startClues, ...c.extraClues])
          expect(holds(ctx, truth, cl), clueText(c, cl)).toBe(true);
      });

      it('the starting clues prove exactly one thief', () => {
        expect(solve(ctx, c.startClues).thieves).toEqual([thief]);
      });

      it('needs every starting clue', () => {
        c.startClues.forEach((_, i) => {
          const fewer = c.startClues.filter((_, j) => j !== i);
          expect(solve(ctx, fewer).thieves.length).toBeGreaterThan(1);
        });
      });

      it('no single starting clue gives it away', () => {
        for (const cl of c.startClues)
          expect(solve(ctx, [cl]).thieves.length).toBeGreaterThanOrEqual(
            n === 5 ? 3 : 4
          );
      });

      it('each hint narrows the field on its own', () => {
        const counts = [1, 2, 3].map(
          (k) => solve(ctx, c.extraClues.slice(0, k)).thieves.length
        );
        if (n === 5) expect(counts).toEqual([4, 3, 2]);
        else {
          expect(counts[0]).toBeLessThan(n);
          expect(counts[1]).toBeLessThan(counts[0]!);
          expect(counts[2]).toBe(2);
        }
        expect(solve(ctx, [...c.startClues, ...c.extraClues]).thieves).toEqual([
          thief,
        ]);
      });
    });
  }
});
