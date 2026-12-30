/**
 * Follows a talk against its script: feed it words as they are recognised, and it says
 * which part is being spoken. Recognition is full of mistakes and speakers improvise, so no
 * single word counts; the best path through the whole script does.
 */

const MATCH = 2;
const WRONG = -0.6; // heard something else at this point in the script
const EXTRA = -0.35; // heard a word that isn't in the script
const MISSED = -0.35; // a script word nobody heard
const JUMP = -9; // left out a whole passage
const FORGET = 0.985; // old evidence fades, so a late jump can still win

export const wordsOf = (text: string): string[] => text.toLowerCase().replace(/[’']/g, "").match(/[a-z0-9]+/g) ?? [];

export type Follower = {
  /** Take in words heard at a moment. Returns the part being spoken and when it began. */
  hear: (words: string[], atMs: number) => { part: number; sinceMs: number };
  /** Someone moved the talk on by hand. */
  moveTo: (part: number) => void;
};

export function follow(parts: string[]): Follower {
  const script = parts.map(wordsOf);
  const words = script.flat();
  const partOf = script.flatMap((w, i) => w.map(() => i));
  const count = new Map<string, number>();
  for (const w of words) count.set(w, (count.get(w) ?? 0) + 1);
  // "the" says little about where we are; "timetable" says a lot.
  const weight = words.map((w) => (MATCH * Math.max(1, Math.min(w.length, 7) - 1)) / 3 / Math.sqrt(count.get(w) ?? 1));

  let score = words.map((_, j) => -0.05 * j);
  let part = 0;
  let since = 0;
  let firstSign = 0;
  let agreed = 0; // heard words in a row that put us in a later part

  const hearOne = (heard: string, atMs: number) => {
    let best = Number.NEGATIVE_INFINITY; // best score at or before j, for jumps forward
    const next = new Array<number>(words.length);
    for (let j = 0; j < words.length; j++) {
      const from = j > 0 ? score[j - 1] : 0;
      best = Math.max(best, from);
      const step = Math.max(from, best + JUMP) + (words[j] === heard ? weight[j] : WRONG);
      next[j] = Math.max(step, score[j] + EXTRA, j > 0 ? next[j - 1] + MISSED : Number.NEGATIVE_INFINITY);
    }
    score = next.map((s) => s * FORGET);
    const at = score.indexOf(Math.max(...score));
    // Parts only move forward, and only once several words agree.
    if (partOf[at] <= part) agreed = 0;
    else if (agreed++ === 0) firstSign = atMs;
    if (agreed >= 5) {
      part = partOf[at];
      since = firstSign;
      agreed = 0;
    }
  };

  return {
    hear: (heard, atMs) => {
      for (const w of heard) hearOne(w, atMs);
      return { part, sinceMs: since };
    },
    moveTo: (next) => {
      if (next <= part) return;
      part = next;
      agreed = 0;
      // Start the search again from the top of that part.
      const start = partOf.indexOf(next);
      score = words.map((_, j) => (j < start ? -50 : -0.05 * (j - start)));
    },
  };
}
