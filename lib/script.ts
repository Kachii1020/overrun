import { wordsOf } from "./follow";

/** The sentences of a script. Joined, they give back the script unchanged. */
export const sentencesOf = (script: string): string[] => script.match(/[^.!?\n]*(?:[.!?]+["”’)]*\s*|\n+|$)/g)?.filter(Boolean) ?? [];

/** How long the marked sentences took, going by this person's own pace in the rehearsal. */
export function struckSec(script: string, struck: number[], spentSec: number): number {
  const lengths = sentencesOf(script).map((s) => wordsOf(s).length);
  const all = lengths.reduce((a, b) => a + b, 0);
  const cut = lengths.reduce((sum, n, i) => (struck.includes(i) ? sum + n : sum), 0);
  return all ? Math.round((spentSec * cut) / all) : 0;
}

/** The script without the marked sentences. */
export const kept = (script: string, struck: number[] = []): string =>
  sentencesOf(script).filter((_, i) => !struck.includes(i)).join("").trim();
