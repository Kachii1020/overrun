import type { Section } from "./allocate";
import { wordsOf } from "./follow";
import { type Choice, leaveOut, shorten } from "./shorten";

/** The sentences of a script. Joined, they give back the script unchanged. */
export const sentencesOf = (script: string): string[] => script.match(/[^.!?\n]*(?:[.!?]+["”’)]*\s*|\n+|$)/g)?.filter(Boolean) ?? [];

const count = (text: string) => wordsOf(text).length;

/** The model's judgements, if they belong to this script. */
const judgedOf = (s: Section) => {
  const n = sentencesOf(s.script ?? "").length;
  return n > 0 && s.judged?.length === n ? s.judged : null;
};

export type Line = { text: string; choice: Choice; short: string };

/** Every sentence of a part, with what its speaker has decided about it. */
export function linesOf(s: Section): Line[] {
  const judged = judgedOf(s);
  return sentencesOf(s.script ?? "").map((text, i) => {
    const short = judged?.[i].short ?? "";
    return { text, short, choice: s.struck?.includes(i) ? "drop" : short && s.shortened?.includes(i) ? "short" : "keep" };
  });
}

/** How long the cuts save, going by this person's own pace in the rehearsal. */
export function savedSec(lines: Line[], spentSec: number): number {
  const all = lines.reduce((sum, l) => sum + count(l.text), 0);
  const cut = lines.reduce(
    (sum, l) => sum + (l.choice === "keep" ? 0 : count(l.text) - (l.choice === "short" ? count(l.short) : 0)),
    0,
  );
  return all ? Math.round((spentSec * cut) / all) : 0;
}

/**
 * What to keep, shorten and drop so that a part that took `spentSec` takes `targetSec`. What is crossed out stays
 * crossed out and what was brought back stays in; the rest is chosen around that.
 */
export function suggest(s: Section, spentSec: number, targetSec: number): Choice[] | null {
  const judged = judgedOf(s);
  if (!judged || spentSec <= 0) return null;
  const sentences = sentencesOf(s.script ?? "");
  const all = sentences.reduce((sum, x) => sum + count(x), 0);
  const kept = new Set(s.kept);
  const out = new Set(s.struck);
  // Without the sentence it leans on, one that nobody asked to keep makes no sense.
  judged.forEach((j, i) => j.leansOn < i && out.has(j.leansOn) && !kept.has(i) && out.add(i));
  const open = [...sentences.keys()].filter((i) => !kept.has(i) && !out.has(i));
  const chosen = shorten(
    open.map((i) => sentences[i]),
    open.map((i) => ({ ...judged[i], leansOn: open.indexOf(judged[i].leansOn) })),
    (all * targetSec) / spentSec - [...kept].reduce((sum, i) => sum + count(sentences[i] ?? ""), 0),
  );
  return sentences.map((_, i) => (out.has(i) ? "drop" : (chosen[open.indexOf(i)] ?? "keep")));
}

/** A steady pace for a talk, in words a minute, until a rehearsal shows the speaker's own. */
export const PACE = 130;

/** How long each part should take to say. One without a script is taken at its plan. */
export const estimate = (sections: Section[]): number[] =>
  sections.map((s) => (s.script?.trim() ? Math.max(1, Math.round((count(s.script) * 60) / PACE)) : s.planSec));

/** Whole sentences to leave out, for someone already on stage or about to be: no new wording to learn. */
export function skipNow(s: Section, planSec: number, givenSec: number): string[] {
  const judged = judgedOf(s);
  if (!judged || givenSec >= planSec) return [];
  const sentences = sentencesOf(s.script ?? "");
  const all = sentences.reduce((sum, x) => sum + count(x), 0);
  return leaveOut(sentences, judged, (all * (planSec - givenSec)) / planSec).map((i) => sentences[i].trim());
}

/** The part once its cuts are made: a shorter script, and the judgements of what is left. */
export function settle(s: Section): Pick<Section, "script" | "judged"> {
  const judged = judgedOf(s);
  const left = linesOf(s).flatMap((l, i) => (l.choice === "drop" ? [] : [{ ...l, i }]));
  const script = left
    .map((l) => (l.choice === "short" ? l.short + (/\s+$/.exec(l.text)?.[0] ?? "") : l.text))
    .join("")
    .trim();
  if (!judged) return { script };
  const now = new Map(left.map((l, at) => [l.i, at]));
  return {
    script,
    judged: left.map((l) => ({
      worth: judged[l.i].worth,
      short: l.choice === "short" ? "" : l.short,
      leansOn: now.get(judged[l.i].leansOn) ?? -1,
    })),
  };
}
