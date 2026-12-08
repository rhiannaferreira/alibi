/**
 * Alibi case model. A case is a row of five spots (seats, towels, loungers…)
 * with five suspects. Each suspect was at exactly one spot. Something went
 * missing from one known spot (the "scene of the crime"), so the thief is
 * whoever was sitting there. Clues are facts about who sat where; the solver
 * enumerates all 120 seatings to prove the thief is uniquely determined.
 *
 * Left and right are always as drawn on screen; spot 0 is the far left.
 */

export const SPOT_COUNT = 5;

export type Color = 'red' | 'blue' | 'green' | 'yellow' | 'purple';
export const COLORS: readonly Color[] = [
  'red',
  'blue',
  'green',
  'yellow',
  'purple',
];

export type Wearable = 'hat' | 'glasses' | 'scarf';
export const WEARABLES: readonly Wearable[] = ['hat', 'glasses', 'scarf'];

export interface Suspect {
  id: string;
  name: string;
  /** One-line flavor shown on the suspect card. Never a clue. */
  blurb: string;
  color: Color;
  hat: boolean;
  glasses: boolean;
  scarf: boolean;
  /** Art only. */
  skin: string;
  hair: string;
  hairStyle: 'short' | 'long' | 'bun' | 'curly' | 'bald';
}

/** A property some suspects share. */
export type Trait =
  | { kind: 'color'; color: Color }
  | { kind: 'wears'; item: Wearable }
  | { kind: 'without'; item: Wearable };

/** Who a clue is about. */
export type Who =
  | { kind: 'suspect'; id: string }
  /** "the person in glasses": only used when exactly one suspect matches. */
  | { kind: 'unique'; trait: Trait }
  | { kind: 'thief' };

export type Region = 'end' | 'middle' | 'inner' | 'left2' | 'right2';
/** Spots in a region for a row of n spots. */
export function regionSpots(r: Region, n: number): number[] {
  switch (r) {
    case 'end':
      return [0, n - 1];
    case 'middle':
      return n % 2 ? [(n - 1) / 2] : [];
    case 'inner':
      return Array.from({ length: n - 2 }, (_, i) => i + 1);
    case 'left2':
      return [0, 1];
    case 'right2':
      return [n - 2, n - 1];
  }
}

export type Mode = 'easy' | 'hard';
export const MODES: readonly Mode[] = ['easy', 'hard'];

export type Clue =
  | { type: 'at'; who: Who; spot: number; not: boolean }
  | { type: 'region'; who: Who; region: Region; not: boolean }
  | { type: 'nextTo'; a: Who; b: Who; not: boolean }
  /** a somewhere left of b (`direct`: immediately left). */
  | { type: 'leftOf'; a: Who; b: Who; direct: boolean }
  /** exactly `gap` empty-of-them spots between a and b, i.e. |pa-pb| = gap+1. */
  | { type: 'gap'; a: Who; b: Who; gap: number }
  /** every / no suspect with `trait` sat in `region`. */
  | { type: 'group'; trait: Trait; region: Region; all: boolean }
  /** two people with `trait` sat next to each other (or never did). */
  | { type: 'pairNextTo'; trait: Trait; not: boolean }
  | { type: 'thiefIs'; trait: Trait }
  /** `who` sat somewhere between a and b. */
  | { type: 'between'; who: Who; a: Who; b: Who }
  /** exactly `count` people with `trait` sat to the left of `of`. */
  | { type: 'countLeft'; trait: Trait; of: Who; count: number };

export interface Scene {
  theme: SceneTheme;
  /** e.g. "Row F, Seat 1"…; shown under each spot. */
  spotLabels: readonly string[];
  /** Singular noun for a spot: "seat", "towel", "lounger". */
  spotNoun: string;
  /** Preposition for a spot: "in seat C", "on towel A", "at place E". */
  spotPrep: 'in' | 'on' | 'at';
}

export type SceneTheme =
  | 'theater'
  | 'bus'
  | 'beach'
  | 'wedding'
  | 'gate'
  | 'campfire'
  | 'pool'
  | 'diner'
  | 'library'
  | 'subway';

export interface CaseFile {
  /** Stable id, never shown. */
  id: string;
  mode: Mode;
  title: string;
  /** Two or three sentences setting the scene. */
  story: string;
  /** What went missing, e.g. "the wedding ring". */
  item: string;
  /** Emoji used in the art and share text. */
  itemEmoji: string;
  scene: Scene;
  suspects: readonly Suspect[];
  /** Index of the spot the item was taken from. */
  crimeSpot: number;
  /** Clues everyone starts with. Together they prove who did it. */
  startClues: readonly Clue[];
  /** Hints you can buy, easiest last. Each one narrows things further. */
  extraClues: readonly Clue[];
  /** The true seating: seating[spot] = suspect id. */
  seating: readonly string[];
  /** A short, plain explanation shown after the case closes. */
  explanation: string;
}
