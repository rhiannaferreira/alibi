import type { CaseFile, Clue, Region, Trait, Who } from './case';

type Ctx = Pick<CaseFile, 'suspects' | 'scene'>;

const ITEM_NOUN = { hat: 'a hat', glasses: 'glasses', scarf: 'a scarf' };

/** "in red", "wearing glasses", "without a hat" */
export const traitPhrase = (t: Trait): string => {
  switch (t.kind) {
    case 'color':
      return `in ${t.color}`;
    case 'wears':
      return `wearing ${ITEM_NOUN[t.item]}`;
    case 'without':
      return `without ${ITEM_NOUN[t.item]}`;
  }
};

const whoText = (ctx: Ctx, w: Who, capital = false): string => {
  let s: string;
  switch (w.kind) {
    case 'suspect':
      return ctx.suspects.find((x) => x.id === w.id)?.name ?? w.id;
    case 'unique':
      s = `the person ${traitPhrase(w.trait)}`;
      break;
    case 'thief':
      s = 'the thief';
      break;
  }
  return capital ? s[0]!.toUpperCase() + s.slice(1) : s;
};

const regionText = (ctx: Ctx, r: Region): string => {
  const n = ctx.scene.spotNoun;
  const p = ctx.scene.spotPrep;
  switch (r) {
    case 'end':
      return `at one of the two ends`;
    case 'middle':
      return `${p} the middle ${n}`;
    case 'inner':
      return `${p} one of the middle three ${n}s`;
    case 'left2':
      return `${p} one of the two ${n}s on the left`;
    case 'right2':
      return `${p} one of the two ${n}s on the right`;
  }
};

export const spotName = (scene: CaseFile['scene'], i: number): string =>
  `${scene.spotNoun} ${scene.spotLabels[i] ?? i + 1}`;
const spotText = (ctx: Ctx, i: number): string =>
  `${ctx.scene.spotPrep} ${spotName(ctx.scene, i)}`;

const NUM = ['no', 'one', 'two', 'three'];

/** Plain-English sentence for a clue. */
export function clueText(ctx: Ctx, c: Clue): string {
  const W = (w: Who) => whoText(ctx, w, true);
  const w = (x: Who) => whoText(ctx, x);
  const n = ctx.scene.spotNoun;
  switch (c.type) {
    case 'at':
      return c.not
        ? `${W(c.who)} was not ${spotText(ctx, c.spot)}.`
        : `${W(c.who)} was ${spotText(ctx, c.spot)}.`;
    case 'region':
      if (!c.not) return `${W(c.who)} was ${regionText(ctx, c.region)}.`;
      return c.region === 'end'
        ? `${W(c.who)} was not at either end.`
        : `${W(c.who)} was not ${regionText(ctx, c.region).replace('one of ', '')}.`;
    case 'nextTo':
      return c.not
        ? `${W(c.a)} was not next to ${w(c.b)}.`
        : `${W(c.a)} was right next to ${w(c.b)}.`;
    case 'leftOf':
      return c.direct
        ? `${W(c.a)} was directly to the left of ${w(c.b)}.`
        : `${W(c.a)} was somewhere to the left of ${w(c.b)}.`;
    case 'gap':
      return `There ${c.gap === 1 ? 'was exactly one' : `were exactly ${NUM[c.gap]}`} ${n}${c.gap === 1 ? '' : 's'} between ${w(c.a)} and ${w(c.b)}.`;
    case 'group': {
      const who = traitPhrase(c.trait);
      return c.all
        ? `Everyone ${who} was ${regionText(ctx, c.region).replace('one of ', '')}.`
        : `Nobody ${who} was ${regionText(ctx, c.region).replace('one of ', '')}.`;
    }
    case 'pairNextTo': {
      const who = traitPhrase(c.trait);
      return c.not
        ? `No two people ${who} sat next to each other.`
        : `Two people ${who} sat side by side.`;
    }
    case 'thiefIs':
      return `The thief was ${traitPhrase(c.trait)}.`;
    case 'between':
      return `${W(c.who)} sat somewhere between ${w(c.a)} and ${w(c.b)}.`;
    case 'countLeft': {
      const who = traitPhrase(c.trait);
      if (c.count === 0)
        return `Nobody ${who} sat anywhere to the left of ${w(c.of)}.`;
      return `Exactly ${NUM[c.count]} ${c.count === 1 ? 'person' : 'people'} ${who} sat to the left of ${w(c.of)}.`;
    }
  }
}
