import { wordsOf } from "./follow";

/** What a reader thinks of one sentence. It judges; `shorten` does the sums. */
export type Judgement = {
  /** 0 to 10: how much the talk loses without it. */
  worth: number;
  /** The same thing in fewer words, or "" if there is no good short version. */
  short: string;
  /** Position of the earlier sentence this one makes no sense without, or -1. */
  leansOn: number;
};

export type Choice = "keep" | "short" | "drop";

const count = (text: string) => wordsOf(text).length;
/** A short version says a little less, and is one more change to remember on stage. */
const shortWorth = (worth: number) => worth * 0.85 - 0.5;

/**
 * Picks what to keep, shorten and drop so that the script fits `room` words and loses the least.
 * A sentence stays only if the one it leans on stays. This is a knapsack over a tree, solved
 * exactly, so the same judgements answer any time limit at once, without asking anyone again.
 */
export function shorten(sentences: string[], judged: Judgement[], room: number): Choice[] {
  const size = Math.max(0, Math.floor(room));
  const full = sentences.map(count);
  const parent = judged.map((j, i) => (j.leansOn >= 0 && j.leansOn < i ? j.leansOn : -1));
  const children = sentences.map((_, i) => parent.flatMap((p, c) => (p === i ? [c] : [])));
  const roots = parent.flatMap((p, i) => (p === -1 ? [i] : []));

  // order: each sentence before those that lean on it; skip[k] = where to go when k is dropped.
  const order: number[] = [];
  const skip: number[] = [];
  const visit = (i: number) => {
    const at = order.push(i) - 1;
    children[i].forEach(visit);
    skip[at] = order.length;
  };
  roots.forEach(visit);

  const best = Array.from({ length: order.length + 1 }, () => new Float64Array(size + 1));
  const pick: Choice[][] = order.map(() => []);
  for (let k = order.length - 1; k >= 0; k--) {
    const i = order[k];
    const worth = Math.max(0, judged[i].worth) + 0.01; // a worthless sentence still beats silence
    const short = judged[i].short ? count(judged[i].short) : 0;
    for (let w = 0; w <= size; w++) {
      let top = best[skip[k]][w];
      let choice: Choice = "drop";
      if (short > 0 && short < full[i] && short <= w && best[k + 1][w - short] + shortWorth(worth) > top) {
        top = best[k + 1][w - short] + shortWorth(worth);
        choice = "short";
      }
      if (full[i] <= w && best[k + 1][w - full[i]] + worth > top) {
        top = best[k + 1][w - full[i]] + worth;
        choice = "keep";
      }
      best[k][w] = top;
      pick[k][w] = choice;
    }
  }

  const out: Choice[] = sentences.map(() => "drop");
  let w = size;
  for (let k = 0; k < order.length; ) {
    const i = order[k];
    out[i] = pick[k][w];
    if (out[i] === "drop") k = skip[k];
    else {
      w -= out[i] === "keep" ? full[i] : count(judged[i].short);
      k++;
    }
  }
  return out;
}

/**
 * What to leave out on stage to save this many words. Going from the least worth up, each sentence has one fixed
 * place in the order, so as time runs out the list only grows and nothing on it comes back.
 */
export function leaveOut(sentences: string[], judged: Judgement[], save: number): number[] {
  const left = new Set(sentences.keys());
  const out: number[] = [];
  for (let saved = 0; saved < save && left.size > 0; ) {
    const needed = new Set([...left].map((i) => judged[i].leansOn));
    const free = [...left].filter((i) => !needed.has(i));
    const next = free.reduce((a, b) => (judged[b].worth < judged[a].worth ? b : a));
    left.delete(next);
    out.push(next);
    saved += count(sentences[next]);
  }
  return out.sort((a, b) => a - b);
}
