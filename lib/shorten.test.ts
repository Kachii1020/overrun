import { expect, it } from "vitest";
import { wordsOf } from "./follow";
import { type Choice, type Judgement, shorten } from "./shorten";

let seed = 11;
const random = (n: number) => (seed = (seed * 48271) % 2147483647) % n;
const say = (n: number) => Array.from({ length: n }, () => "word").join(" ");

function value(sentences: string[], judged: Judgement[], choices: Choice[]) {
  let words = 0;
  let worth = 0;
  for (const [i, c] of choices.entries()) {
    if (c === "drop") continue;
    const parent = judged[i].leansOn;
    if (parent >= 0 && choices[parent] === "drop") return null;
    if (c === "short" && !judged[i].short) return null;
    words += wordsOf(c === "keep" ? sentences[i] : judged[i].short).length;
    const full = judged[i].worth + 0.01;
    worth += c === "keep" ? full : full * 0.85 - 0.5;
  }
  return { words, worth };
}

it("matches a check of every possible combination, and never runs past the room", () => {
  for (let round = 0; round < 150; round++) {
    const n = 1 + random(6);
    const sentences = Array.from({ length: n }, () => say(2 + random(9)));
    const judged = sentences.map((s, i) => ({
      worth: random(11),
      short: random(2) ? say(1 + random(wordsOf(s).length - 1)) : "",
      leansOn: i && random(3) === 0 ? random(i) : -1,
    }));
    const room = random(40);
    let best = 0;
    for (let code = 0; code < 3 ** n; code++) {
      const choices = sentences.map((_, i) => (["keep", "short", "drop"] as const)[Math.floor(code / 3 ** i) % 3]);
      const v = value(sentences, judged, choices);
      if (v && v.words <= room) best = Math.max(best, v.worth);
    }
    const got = value(sentences, judged, shorten(sentences, judged, room));
    expect(got).not.toBeNull();
    expect(got!.words).toBeLessThanOrEqual(room);
    expect(got!.worth).toBeCloseTo(best, 6);
  }
});

it("leaves a script alone when it already fits", () => {
  const sentences = [say(5), say(5)];
  const judged = sentences.map(() => ({ worth: 0, short: say(2), leansOn: -1 }));
  expect(shorten(sentences, judged, 10)).toEqual(["keep", "keep"]);
});
