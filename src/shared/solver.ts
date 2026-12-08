import {
  regionSpots,
  SPOT_COUNT,
  type Clue,
  type Suspect,
  type Trait,
  type Who,
} from './case';

/** pos[suspectIndex] = spot index. */
export type Seating = readonly number[];

export interface SolveContext {
  suspects: readonly Suspect[];
  crimeSpot: number;
}

export const hasTrait = (s: Suspect, t: Trait): boolean => {
  switch (t.kind) {
    case 'color':
      return s.color === t.color;
    case 'wears':
      return s[t.item];
    case 'without':
      return !s[t.item];
  }
};

export const matching = (suspects: readonly Suspect[], t: Trait): Suspect[] =>
  suspects.filter((s) => hasTrait(s, t));

/** Every way to seat n suspects in n spots. */
export function allSeatings(n = SPOT_COUNT): number[][] {
  const out: number[][] = [];
  const cur: number[] = [];
  const used = new Array<boolean>(n).fill(false);
  const rec = () => {
    if (cur.length === n) {
      out.push([...cur]);
      return;
    }
    for (let i = 0; i < n; i++) {
      if (used[i]) continue;
      used[i] = true;
      cur.push(i);
      rec();
      cur.pop();
      used[i] = false;
    }
  };
  rec();
  return out;
}

const SEATINGS = new Map<number, number[][]>();
const seatingsFor = (n: number): number[][] => {
  let s = SEATINGS.get(n);
  if (!s) SEATINGS.set(n, (s = allSeatings(n)));
  return s;
};

/** Index of the suspect in `crimeSpot` for this seating. */
export const thiefOf = (ctx: SolveContext, pos: Seating): number =>
  pos.indexOf(ctx.crimeSpot);

/** The spot `who` sat in. */
function spotOf(ctx: SolveContext, pos: Seating, who: Who): number {
  switch (who.kind) {
    case 'suspect': {
      const i = ctx.suspects.findIndex((s) => s.id === who.id);
      if (i < 0) throw new Error(`Unknown suspect ${who.id}`);
      return pos[i]!;
    }
    case 'unique': {
      const m = ctx.suspects
        .map((s, i) => (hasTrait(s, who.trait) ? i : -1))
        .filter((i) => i >= 0);
      if (m.length !== 1)
        throw new Error(`"unique" trait matches ${m.length} suspects`);
      return pos[m[0]!]!;
    }
    case 'thief':
      return ctx.crimeSpot;
  }
}

export function holds(ctx: SolveContext, pos: Seating, clue: Clue): boolean {
  switch (clue.type) {
    case 'at':
      return (spotOf(ctx, pos, clue.who) === clue.spot) !== clue.not;
    case 'region':
      return (
        regionSpots(clue.region, pos.length).includes(
          spotOf(ctx, pos, clue.who)
        ) !== clue.not
      );
    case 'nextTo':
      return (
        (Math.abs(spotOf(ctx, pos, clue.a) - spotOf(ctx, pos, clue.b)) ===
          1) !==
        clue.not
      );
    case 'leftOf': {
      const a = spotOf(ctx, pos, clue.a);
      const b = spotOf(ctx, pos, clue.b);
      return clue.direct ? b - a === 1 : a < b;
    }
    case 'gap':
      return (
        Math.abs(spotOf(ctx, pos, clue.a) - spotOf(ctx, pos, clue.b)) ===
        clue.gap + 1
      );
    case 'group': {
      const region = regionSpots(clue.region, pos.length);
      const spots = ctx.suspects
        .map((s, i) => (hasTrait(s, clue.trait) ? pos[i]! : -1))
        .filter((p) => p >= 0);
      return clue.all
        ? spots.every((p) => region.includes(p))
        : spots.every((p) => !region.includes(p));
    }
    case 'pairNextTo': {
      const spots = ctx.suspects
        .map((s, i) => (hasTrait(s, clue.trait) ? pos[i]! : -1))
        .filter((p) => p >= 0);
      const any = spots.some((p) => spots.includes(p + 1));
      return any !== clue.not;
    }
    case 'thiefIs': {
      const t = thiefOf(ctx, pos);
      return hasTrait(ctx.suspects[t]!, clue.trait);
    }
    case 'between': {
      const p = spotOf(ctx, pos, clue.who);
      const a = spotOf(ctx, pos, clue.a);
      const b = spotOf(ctx, pos, clue.b);
      return p > Math.min(a, b) && p < Math.max(a, b);
    }
    case 'countLeft': {
      const of = spotOf(ctx, pos, clue.of);
      const n = ctx.suspects.filter(
        (s, i) => hasTrait(s, clue.trait) && pos[i]! < of
      ).length;
      return n === clue.count;
    }
  }
}

export interface SolveResult {
  /** Seatings consistent with every clue. */
  seatings: number[][];
  /** Suspect indices that could still be the thief. */
  thieves: number[];
}

export function solve(ctx: SolveContext, clues: readonly Clue[]): SolveResult {
  const seatings = seatingsFor(ctx.suspects.length).filter((p) =>
    clues.every((c) => holds(ctx, p, c))
  );
  const thieves = [...new Set(seatings.map((p) => thiefOf(ctx, p)))].sort();
  return { seatings, thieves };
}
