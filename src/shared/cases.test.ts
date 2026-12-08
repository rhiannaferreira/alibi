import { describe, expect, it } from 'vitest';
import { CASES } from './cases';
import { clueText } from './clueText';
import { holds, solve } from './solver';

describe('every case', () => {
  it('has unique ids and five distinct suspects', () => {
    expect(new Set(CASES.map((c) => c.id)).size).toBe(CASES.length);
    expect(CASES.length).toBeGreaterThanOrEqual(7);
    for (const c of CASES) {
      expect(c.suspects).toHaveLength(5);
      expect(new Set(c.seating)).toEqual(new Set(c.suspects.map((s) => s.id)));
    }
  });

  for (const c of CASES) {
    describe(c.title, () => {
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
          expect(solve(ctx, [cl]).thieves.length).toBeGreaterThanOrEqual(3);
      });

      it('each hint narrows the field on its own', () => {
        const counts = [1, 2, 3].map(
          (k) => solve(ctx, c.extraClues.slice(0, k)).thieves.length
        );
        expect(counts).toEqual([4, 3, 2]);
        expect(solve(ctx, [...c.startClues, ...c.extraClues]).thieves).toEqual([
          thief,
        ]);
      });
    });
  }
});
