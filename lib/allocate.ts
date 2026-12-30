/** Everything here is pure arithmetic in whole seconds. No clock, no network, no model. */

import type { Judgement } from "./shorten";

export type Section = {
  id: string;
  speaker: string;
  title: string;
  planSec: number;
  locked: boolean;
  /** What this person plans to say, in full or as notes. Lets a phone follow along. */
  script?: string;
  /** Sentences of the script this person has marked to leave out, by position. */
  struck?: number[];
  /** Sentences they will say in the shorter version. */
  shortened?: number[];
  /** Sentences the speaker brought back: a new suggestion leaves them in. */
  kept?: number[];
  /** What the model made of each sentence. */
  judged?: Judgement[];
};

export type Cut = {
  id: string;
  spentSec: number;
  /** Seconds taken back from this section's own overrun. */
  ownSec: number;
  /** Seconds this section gives up to cover what is still left over. */
  sharedSec: number;
  targetSec: number;
  /** True when the section gave the most the cap allows. */
  atCap: boolean;
};

export type Allocation = {
  totalSec: number;
  overSec: number;
  cuts: Cut[];
  /** Seconds that no fair cut could cover. Zero means the talk fits. */
  shortSec: number;
};

/**
 * Split `total` across items by weight, never above an item's cap.
 * When an item hits its cap, the rest is split again among the others.
 * Whole seconds in, whole seconds out; the parts always add up to
 * min(total, sum of usable caps).
 */
export function share(total: number, weights: number[], caps: number[]): number[] {
  const usable = weights.map((w, i) => (w > 0 ? Math.max(0, Math.floor(caps[i])) : 0));
  const goal = Math.min(Math.max(0, Math.floor(total)), usable.reduce((a, b) => a + b, 0));
  const exact = weights.map(() => 0);
  let open = weights.map((_, i) => i).filter((i) => usable[i] > 0);
  let left = goal;

  while (open.length > 0 && left > 0) {
    const weight = open.reduce((sum, i) => sum + weights[i], 0);
    const full = open.filter((i) => (left * weights[i]) / weight >= usable[i]);
    if (full.length === 0) {
      for (const i of open) exact[i] = (left * weights[i]) / weight;
      break;
    }
    for (const i of full) {
      exact[i] = usable[i];
      left -= usable[i];
    }
    open = open.filter((i) => !full.includes(i));
  }

  const whole = exact.map((x) => Math.floor(x + 1e-9));
  let spare = goal - whole.reduce((a, b) => a + b, 0);
  const byRemainder = exact
    .map((x, i) => ({ i, rest: x - whole[i] }))
    .filter(({ i }) => whole[i] < usable[i])
    .sort((a, b) => b.rest - a.rest || a.i - b.i);
  for (const { i } of byRemainder) {
    if (spare <= 0) break;
    whole[i] += 1;
    spare -= 1;
  }
  return whole;
}

/**
 * Who gives up how much, after a rehearsal that ran `spent` seconds per section.
 * 1. Sections that ran past their own plan give that time back first.
 * 2. Whatever is left is shared by everyone, in proportion to how long they spoke.
 * Locked sections are never cut, and no section loses more than `capPct` of its time.
 */
export function allocate(
  sections: Section[],
  spent: number[],
  limitSec: number,
  capPct: number,
): Allocation {
  const totalSec = spent.reduce((a, b) => a + b, 0);
  const overSec = totalSec - limitSec;
  const need = Math.max(0, overSec);
  const caps = sections.map((s, i) => (s.locked ? 0 : Math.floor((spent[i] * capPct) / 100)));

  const overruns = sections.map((s, i) => (s.locked ? 0 : Math.max(0, spent[i] - s.planSec)));
  const own = share(need, overruns, caps.map((c, i) => Math.min(c, overruns[i])));
  const afterOwn = need - own.reduce((a, b) => a + b, 0);
  const shared = share(afterOwn, sections.map((s, i) => (s.locked ? 0 : spent[i])), caps.map((c, i) => c - own[i]));

  const cuts = sections.map((s, i) => {
    const cut = own[i] + shared[i];
    return {
      id: s.id,
      spentSec: spent[i],
      ownSec: own[i],
      sharedSec: shared[i],
      targetSec: spent[i] - cut,
      atCap: cut > 0 && cut === caps[i],
    };
  });
  return { totalSec, overSec, cuts, shortSec: afterOwn - shared.reduce((a, b) => a + b, 0) };
}

/** Whole seconds each section of a finished run took; they add up to the rounded total. */
export function spentSeconds(run: { marks: number[]; totalSec: number | null }): number[] {
  const edges = [...run.marks, run.totalSec ?? 0].map(Math.round);
  return edges.slice(1).map((end, i) => Math.max(0, end - edges[i]));
}
