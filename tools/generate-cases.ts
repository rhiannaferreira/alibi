/**
 * Builds src/shared/cases.ts from the hand-written case seeds below.
 *
 *   npx jiti tools/generate-cases.ts
 *
 * For each seed it rolls suspect traits and a true seating (seeded, so the
 * output is stable), lists every true clue, then searches for a set of
 * starting clues that (1) proves exactly one thief, (2) needs every one of
 * those clues, and (3) gives nothing away on its own. Hint clues are picked so
 * each one makes the answer easier to see. `cases.test.ts` re-checks all of it.
 */
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import {
  COLORS,
  REGIONS,
  WEARABLES,
  type CaseFile,
  type Clue,
  type Color,
  type Region,
  type Scene,
  type Suspect,
  type Trait,
  type Who,
} from '../src/shared/case';
import { clueText } from '../src/shared/clueText';
import {
  hasTrait,
  holds,
  solve,
  type SolveContext,
} from '../src/shared/solver';

type Seed = {
  id: string;
  title: string;
  story: string;
  item: string;
  itemEmoji: string;
  scene: Scene;
  crimeSpot: number;
  /** Starting clues: 3 is a weekday, 4 is a harder weekend case. */
  start: 3 | 4;
  people: [name: string, blurb: string][];
};

const LETTERS = ['A', 'B', 'C', 'D', 'E'];
const seat = (theme: Scene['theme'], noun: string): Scene => ({
  theme,
  spotNoun: noun,
  spotLabels: LETTERS,
  spotPrep:
    noun === 'towel' || noun === 'lounger'
      ? 'on'
      : noun === 'place'
        ? 'at'
        : 'in',
});

const SEEDS: Seed[] = [
  {
    id: 'premiere-statuette',
    title: 'The Premiere Prize',
    story:
      "At the premiere of a tiny indie film, the director's golden statuette sat on seat C while everyone watched the credits roll. When the lights came up, it was gone. Five guests had the five seats in Row F.",
    item: 'the golden statuette',
    itemEmoji: '🏆',
    scene: seat('theater', 'seat'),
    crimeSpot: 2,
    start: 3,
    people: [
      ['Ava', 'Film critic. Has opinions about the score.'],
      ['Bruno', 'Ate all his popcorn during the trailers.'],
      ['Cleo', "The lead actor's cousin. Says so a lot."],
      ['Dev', 'Fell asleep twice. Claims he was "resting his eyes".'],
      ['Esme', 'Wrote the film. Cried at her own jokes.'],
    ],
  },
  {
    id: 'night-bus-ticket',
    title: 'The Night Bus Jackpot',
    story:
      'On the last bus home, a winning lottery ticket was tucked into the seat pocket of seat D on the back bench. By the final stop it had vanished. Five passengers had squeezed onto that back row.',
    item: 'the winning lottery ticket',
    itemEmoji: '🎟️',
    scene: seat('bus', 'seat'),
    crimeSpot: 3,
    start: 3,
    people: [
      ['Felix', 'Night-shift baker. Smells like cinnamon.'],
      ['Gia', 'Was on a very loud phone call.'],
      ['Hugo', 'Carrying a suspiciously large backpack.'],
      ['Imani', 'Fell asleep on a stranger. Twice.'],
      ['Jonah', "Missed his stop. Won't say why."],
    ],
  },
  {
    id: 'beach-watch',
    title: 'Low Tide, High Stakes',
    story:
      "A gold watch was left on towel A while its owner went for a swim. Five sunbathers lay in a neat row of towels, and when the owner came back, the watch didn't.",
    item: 'the gold watch',
    itemEmoji: '⌚',
    scene: seat('beach', 'towel'),
    crimeSpot: 0,
    start: 3,
    people: [
      ['Kai', 'Building a sandcastle with an actual moat.'],
      ['Lena', 'Reading the same page for an hour.'],
      ['Milo', 'Sunburnt in the shape of a book.'],
      ['Nadia', 'Brought three coolers. Shared none.'],
      ['Omar', 'Insists the water is "not that cold".'],
    ],
  },
  {
    id: 'wedding-rings',
    title: 'Something Borrowed',
    story:
      'At the reception, the wedding rings sat in a little box at place E of the head table during the first dance. When the song ended, the box was empty. Five guests had been seated at that end of the table.',
    item: 'the wedding rings',
    itemEmoji: '💍',
    scene: seat('wedding', 'place'),
    crimeSpot: 4,
    start: 4,
    people: [
      ['Priya', 'Maid of honor. Wrote a 12-minute speech.'],
      ['Quinn', 'Best man. Lost the rings once already today.'],
      ['Rosa', "The groom's aunt. Knows everyone's business."],
      ['Sami', 'Plus-one. Nobody knows whose.'],
      ['Tess', 'The photographer. Saw everything, apparently.'],
    ],
  },
  {
    id: 'gate-passport',
    title: 'Final Boarding Call',
    story:
      'At gate 23, a passport was left on seat B while its owner grabbed a coffee. Boarding was called, five travelers in that row stood up, and the passport was nowhere to be seen.',
    item: 'the passport',
    itemEmoji: '📘',
    scene: seat('gate', 'seat'),
    crimeSpot: 1,
    start: 3,
    people: [
      ['Uma', 'Has been in the airport for 19 hours.'],
      ['Victor', 'Wearing a neck pillow like a scarf.'],
      ['Wren', 'Speed-walked to the gate. Is still panting.'],
      ['Xavi', 'Duty-free bag the size of a suitcase.'],
      ['Yara', 'Narrating her trip to her followers.'],
    ],
  },
  {
    id: 'campfire-marshmallows',
    title: "The S'mores Situation",
    story:
      'The last bag of marshmallows was left on camp chair C around the fire. Somebody yelled "bear!" (it was a raccoon), everyone jumped up, and when they sat back down the bag was gone.',
    item: 'the last bag of marshmallows',
    itemEmoji: '🍡',
    scene: seat('campfire', 'chair'),
    crimeSpot: 2,
    start: 4,
    people: [
      ['Zoe', 'Brought a guitar. Knows one song.'],
      ['Arlo', 'Swears he saw the bear first.'],
      ['Bea', 'Built the fire. Will tell you about it.'],
      ['Cyrus', 'Forgot his tent. And his sleeping bag.'],
      ['Dina', 'Has eaten eleven s’mores tonight.'],
    ],
  },
  {
    id: 'pool-trophy',
    title: 'Belly Flop Bandit',
    story:
      'The Belly Flop Champion trophy was sitting on lounger E by the pool. During the victory lap of the cannonball contest, it disappeared. Five swimmers had the five loungers in that row.',
    item: 'the belly flop trophy',
    itemEmoji: '🏆',
    scene: seat('pool', 'lounger'),
    crimeSpot: 4,
    start: 3,
    people: [
      ['Eli', 'Last year’s belly flop champion.'],
      ['Fern', 'Has not gotten her hair wet. Will not.'],
      ['Gus', 'Inflatable flamingo enthusiast.'],
      ['Hana', 'Lifeguard on her day off. Still whistling.'],
      ['Ivo', 'Did a cannonball. Got a 2 out of 10.'],
    ],
  },
  {
    id: 'theater-chocolates',
    title: 'The Matinee Munchies',
    story:
      'A box of fancy chocolates sat on seat D during a sleepy Sunday matinee. Halfway through the second act, the box was gone and only an empty wrapper remained. Five moviegoers had that row to themselves.',
    item: 'the box of chocolates',
    itemEmoji: '🍫',
    scene: seat('theater', 'seat'),
    crimeSpot: 3,
    start: 4,
    people: [
      ['Jade', 'Shushes people. Professionally.'],
      ['Kofi', 'Has seen this movie nine times.'],
      ['Luz', 'Brought her own pillow.'],
      ['Moe', 'Rustles every wrapper he can find.'],
      ['Nell', 'Here for the air conditioning.'],
    ],
  },
  {
    id: 'bus-cake',
    title: 'The Birthday Bus',
    story:
      'A birthday cake in a white box was riding on seat A of the back row of the 42 bus. Somewhere between the library and the park, the box went missing. Five passengers shared the back row.',
    item: 'the birthday cake',
    itemEmoji: '🎂',
    scene: seat('bus', 'seat'),
    crimeSpot: 0,
    start: 3,
    people: [
      ['Orla', 'Knitting a sweater for her cat.'],
      ['Pax', 'Practicing his karaoke song under his breath.'],
      ['Rhea', 'Late for a job interview. Again.'],
      ['Silas', 'Holding a balloon. Unexplained.'],
      ['Tova', 'Has a map of every bus route memorized.'],
    ],
  },
  {
    id: 'beach-map',
    title: 'X Marks the Towel',
    story:
      "A tourist's hand-drawn treasure map was weighed down with a shell on towel D. A gust of wind, a shriek, a splash, and the map was gone. Five beachgoers had the five towels in that row.",
    item: 'the treasure map',
    itemEmoji: '🗺️',
    scene: seat('beach', 'towel'),
    crimeSpot: 3,
    start: 4,
    people: [
      ['Ugo', 'Metal detector. Found three bottle caps.'],
      ['Vera', 'Buried her brother up to the neck.'],
      ['Wade', 'Has been "just dipping a toe" for an hour.'],
      ['Xena', 'Running a lemonade stand without a permit.'],
      ['Yusuf', 'Asleep under a newspaper.'],
    ],
  },
];

// ---------------------------------------------------------------------------

function mulberry32(a: number) {
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const hashStr = (s: string) => {
  let h = 2166136261;
  for (const ch of s) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  return h >>> 0;
};

const SKINS = [
  '#f6d3b3',
  '#e8b48f',
  '#c98d63',
  '#9c6644',
  '#6e4630',
  '#f1c7a8',
];
const HAIRS = [
  '#2b1d14',
  '#5a3825',
  '#a0522d',
  '#d9a441',
  '#1f1f2e',
  '#8a8a8a',
  '#c0392b',
];
const STYLES: Suspect['hairStyle'][] = [
  'short',
  'long',
  'bun',
  'curly',
  'bald',
];

function shuffle<T>(rnd: () => number, a: T[]): T[] {
  const b = [...a];
  for (let i = b.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [b[i], b[j]] = [b[j]!, b[i]!];
  }
  return b;
}

function rollSuspects(rnd: () => number, seed: Seed): Suspect[] {
  for (;;) {
    // four colors, one of them worn twice
    const four = shuffle(rnd, [...COLORS]).slice(0, 4);
    const colors: Color[] = shuffle(rnd, [...four, four[0]!]);
    const wear: Record<string, boolean[]> = {};
    for (const w of WEARABLES) {
      const k = rnd() < 0.5 ? 2 : rnd() < 0.5 ? 1 : 3;
      const on = shuffle(rnd, [0, 1, 2, 3, 4]).slice(0, k);
      wear[w] = [0, 1, 2, 3, 4].map((i) => on.includes(i));
    }
    const styles = shuffle(rnd, STYLES);
    const suspects = seed.people.map(([name, blurb], i): Suspect => ({
      id: name.toLowerCase(),
      name,
      blurb,
      color: colors[i]!,
      hat: wear.hat![i]!,
      glasses: wear.glasses![i]!,
      scarf: wear.scarf![i]!,
      skin: SKINS[Math.floor(rnd() * SKINS.length)]!,
      hair: HAIRS[Math.floor(rnd() * HAIRS.length)]!,
      hairStyle: styles[i]!,
    }));
    const sigs = new Set(
      suspects.map((s) => `${s.color}${+s.hat}${+s.glasses}${+s.scarf}`)
    );
    if (sigs.size === 5) return suspects;
  }
}

function allTraits(): Trait[] {
  return [
    ...COLORS.map((color): Trait => ({ kind: 'color', color })),
    ...WEARABLES.map((item): Trait => ({ kind: 'wears', item })),
    ...WEARABLES.map((item): Trait => ({ kind: 'without', item })),
  ];
}

/** Every true clue about this seating, with some obviously dull ones removed. */
function candidateClues(ctx: SolveContext, pos: number[]): Clue[] {
  const { suspects } = ctx;
  const traits = allTraits();
  const whos: Who[] = suspects.map((s) => ({ kind: 'suspect', id: s.id }));
  for (const t of traits) {
    const m = suspects.filter((s) => hasTrait(s, t));
    if (m.length === 1 && t.kind !== 'without')
      whos.push({ kind: 'unique', trait: t });
  }
  const people = whos;
  const withThief: Who[] = [...people, { kind: 'thief' }];
  const out: Clue[] = [];
  for (const who of people) {
    for (let spot = 0; spot < 5; spot++) {
      if (spot === ctx.crimeSpot) continue; // "X was in seat C" names the thief
      out.push({ type: 'at', who, spot, not: false });
      out.push({ type: 'at', who, spot, not: true });
    }
    for (const region of Object.keys(REGIONS) as Region[])
      for (const not of [false, true])
        out.push({ type: 'region', who, region, not });
  }
  for (const a of withThief)
    for (const b of withThief) {
      if (a === b) continue;
      if (a.kind === 'thief' && b.kind === 'thief') continue;
      out.push({ type: 'nextTo', a, b, not: false });
      out.push({ type: 'nextTo', a, b, not: true });
      out.push({ type: 'leftOf', a, b, direct: true });
      out.push({ type: 'leftOf', a, b, direct: false });
      for (const gap of [1, 2]) out.push({ type: 'gap', a, b, gap });
    }
  for (const t of traits) {
    const m = suspects.filter((s) => hasTrait(s, t)).length;
    if (m >= 2 && m <= 3) {
      for (const region of ['end', 'inner', 'left2', 'right2'] as Region[])
        for (const all of [true, false])
          out.push({ type: 'group', trait: t, region, all });
      out.push({ type: 'pairNextTo', trait: t, not: false });
      out.push({ type: 'pairNextTo', trait: t, not: true });
    }
    if (m >= 2 && m <= 3) out.push({ type: 'thiefIs', trait: t });
  }
  // keep only true clues, drop symmetric duplicates of nextTo/gap
  const seen = new Set<string>();
  return out.filter((c) => {
    if (!holds(ctx, pos, c)) return false;
    let key = JSON.stringify(c);
    if ((c.type === 'nextTo' || c.type === 'gap') && 'a' in c) {
      const k1 = JSON.stringify([c.a, c.b]);
      const k2 = JSON.stringify([c.b, c.a]);
      key = c.type + (k1 < k2 ? k1 : k2) + JSON.stringify(c);
      key = `${c.type}${k1 < k2 ? k1 : k2}${'not' in c ? c.not : ''}${'gap' in c ? c.gap : ''}`;
    }
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

const thiefCount = (ctx: SolveContext, cs: Clue[]) =>
  solve(ctx, cs).thieves.length;

/** How "direct" a clue is; hints prefer direct clues, puzzles prefer relational ones. */
const directness = (c: Clue): number =>
  c.type === 'at' && !c.not
    ? 3
    : c.type === 'thiefIs' || c.type === 'at'
      ? 2
      : c.type === 'region'
        ? 1
        : 0;

const mentionsThief = (c: Clue) => JSON.stringify(c).includes('"thief"');

function pickStart(
  rnd: () => number,
  ctx: SolveContext,
  cands: Clue[],
  k: number
): Clue[] | null {
  const pool = cands.filter(
    (c) => thiefCount(ctx, [c]) >= 3 && !(c.type === 'at' && !c.not)
  );
  let best: { clues: Clue[]; score: number } | null = null;
  for (let tries = 0; tries < 60000; tries++) {
    const pick = shuffle(rnd, pool).slice(0, k);
    const types = new Set(pick.map((c) => c.type));
    if (types.size < k - 1) continue;
    if (pick.filter(mentionsThief).length > 1) continue;
    if (pick.filter((c) => c.type === 'thiefIs').length > 0 && k === 3)
      continue;
    if (thiefCount(ctx, pick) !== 1) continue;
    let needed = true;
    for (let i = 0; i < k && needed; i++)
      if (
        thiefCount(
          ctx,
          pick.filter((_, j) => j !== i)
        ) === 1
      )
        needed = false;
    if (!needed) continue;
    // prefer relational, varied clues; and a decent amount of work to do
    const score =
      types.size * 3 -
      pick.reduce((s, c) => s + directness(c), 0) +
      (pick.some((c) => c.type === 'group' || c.type === 'pairNextTo')
        ? 2
        : 0) +
      rnd();
    if (!best || score > best.score) best = { clues: pick, score };
    if (tries > 8000 && best) break;
  }
  return best?.clues ?? null;
}

/** Three hints. On their own they narrow the suspects to 4, then 3, then 2. */
function pickExtras(
  rnd: () => number,
  ctx: SolveContext,
  cands: Clue[],
  start: Clue[]
): Clue[] | null {
  const startKeys = new Set(start.map((c) => JSON.stringify(c)));
  const pool = cands.filter((c) => !startKeys.has(JSON.stringify(c)));
  for (let tries = 0; tries < 50000; tries++) {
    const pick = shuffle(rnd, pool).slice(0, 3);
    const t1 = thiefCount(ctx, pick.slice(0, 1));
    const t2 = thiefCount(ctx, pick.slice(0, 2));
    const t3 = thiefCount(ctx, pick);
    if (!(t1 === 4 && t2 === 3 && t3 === 2)) continue;
    // each hint should also make the full puzzle tighter
    const s0 = solve(ctx, start).seatings.length;
    const s1 = solve(ctx, [...start, ...pick.slice(0, 1)]).seatings.length;
    const s2 = solve(ctx, [...start, ...pick.slice(0, 2)]).seatings.length;
    if (s0 > 1 && !(s1 < s0)) continue;
    if (s1 > 1 && !(s2 < s1)) continue;
    if (new Set(pick.map((c) => c.type)).size < 2) continue;
    return pick;
  }
  return null;
}

function build(seed: Seed): CaseFile {
  for (let attempt = 0; attempt < 50; attempt++) {
    const rnd = mulberry32(hashStr(seed.id) + attempt * 7919);
    const suspects = rollSuspects(rnd, seed);
    const pos = shuffle(rnd, [0, 1, 2, 3, 4]); // pos[suspect] = spot
    const ctx: SolveContext = { suspects, crimeSpot: seed.crimeSpot };
    const cands = candidateClues(ctx, pos);
    const start = pickStart(rnd, ctx, cands, seed.start);
    if (!start) continue;
    const extras = pickExtras(rnd, ctx, cands, start);
    if (!extras) continue;
    const seating: string[] = [];
    pos.forEach((spot, i) => (seating[spot] = suspects[i]!.id));
    const thief = suspects[pos.indexOf(seed.crimeSpot)]!;
    const full = solve(ctx, start);
    const where = `${seed.scene.spotPrep} ${seed.scene.spotNoun} ${seed.scene.spotLabels[seed.crimeSpot]}`;
    const explanation =
      full.seatings.length === 1
        ? `The clues only fit one seating, and it puts ${thief.name} ${where}, right where ${seed.item} was.`
        : `The clues leave a little wiggle room in the seating, but every arrangement that fits them puts ${thief.name} ${where}, right where ${seed.item} was.`;
    return {
      id: seed.id,
      title: seed.title,
      story: seed.story,
      item: seed.item,
      itemEmoji: seed.itemEmoji,
      scene: seed.scene,
      suspects,
      crimeSpot: seed.crimeSpot,
      startClues: start,
      extraClues: extras,
      seating,
      explanation,
    };
  }
  throw new Error(`Could not build ${seed.id}`);
}

const cases = SEEDS.map(build);
for (const c of cases) {
  console.log(
    `\n# ${c.title} (${c.startClues.length} clues) thief=${c.seating[c.crimeSpot]}`
  );
  console.log(
    '  ',
    c.suspects
      .map(
        (s) =>
          `${s.name}:${s.color}${s.hat ? '+hat' : ''}${s.glasses ? '+glasses' : ''}${s.scarf ? '+scarf' : ''}`
      )
      .join('  ')
  );
  console.log('   seating:', c.seating.join(' '));
  for (const cl of c.startClues) console.log('  *', clueText(c, cl));
  for (const cl of c.extraClues) console.log('  +', clueText(c, cl));
}

const out = `// Generated by tools/generate-cases.ts. Edit the seeds there, not this file.
// Checked by src/shared/cases.test.ts: every case has exactly one possible thief.
import type { CaseFile } from './case';

export const CASES: readonly CaseFile[] = ${JSON.stringify(cases, null, 2)};
`;
const target = fileURLToPath(
  new URL('../src/shared/cases.ts', import.meta.url)
);
writeFileSync(target, out);
console.log(`\nWrote ${cases.length} cases to ${target}`);
