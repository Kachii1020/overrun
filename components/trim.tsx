"use client";

import { useEffect, useState } from "react";
import type { Section } from "@/lib/allocate";
import { words } from "@/lib/format";
import { linesOf, savedSec, suggest } from "@/lib/script";
import type { Choice } from "@/lib/shorten";

type Props = {
  section: Section;
  spentSec: number;
  targetSec: number;
  onChange: (struck: number[], shortened: number[]) => unknown;
  /** Asks the model to judge each sentence; null when there is no model. */
  judge: (() => Promise<boolean>) | null;
};

const at = (choices: Choice[], wanted: Choice) => choices.flatMap((c, i) => (c === wanted ? [i] : []));

/** Turns "cut 43 seconds" into sentences to leave out or say shorter. */
export function Trim({ section, spentSec, targetSec, onChange, judge }: Props) {
  // Show the tap at once; the server's answer replaces it.
  const [tapped, setTapped] = useState<Choice[] | null>(null);
  const [asking, setAsking] = useState(false);
  const saved = JSON.stringify([section.struck, section.shortened, section.script]);
  useEffect(() => setTapped(null), [saved]);

  const lines = linesOf(section).map((l, i) => ({ ...l, choice: tapped?.[i] ?? l.choice }));
  const cutSec = spentSec - targetSec;
  const found = savedSec(lines, spentSec);

  function choose(choices: Choice[]) {
    setTapped(choices);
    onChange(at(choices, "drop"), at(choices, "short"));
  }

  // Once the judgements arrive, the sums are done here, and again whenever the target moves.
  const suggestion = suggest(section, spentSec, targetSec);
  useEffect(() => {
    if (!asking || !suggestion) return;
    setAsking(false);
    choose(suggestion);
  });

  return (
    <section className="trim">
      <h2 aria-live="polite">
        {found === 0
          ? `Tap sentences to leave out ${words(cutSec)}`
          : found < cutSec
            ? `${words(found)} found, ${cutSec - found} to go`
            : `${words(found)} found. That's enough`}
      </h2>
      <progress max={cutSec} value={Math.min(found, cutSec)} aria-label="Seconds found" />
      {judge && (
        <button
          className="button quiet"
          disabled={asking}
          onClick={async () => {
            setAsking(true);
            if (!suggestion && !(await judge())) setAsking(false);
          }}
        >
          {asking ? "Reading your script" : "Suggest what to cut"}
        </button>
      )}
      <p>
        {lines.map((l, i) => (
          <span key={i}>
            <button
              className="line"
              aria-pressed={l.choice !== "keep"}
              onClick={() => choose(lines.map((x, k) => (k !== i ? x.choice : x.choice === "keep" ? "drop" : "keep")))}
            >
              {l.choice === "keep" ? l.text.trim() : <s>{l.text.trim()}</s>}
              {l.choice === "short" && <ins> {l.short}</ins>}
            </button>{" "}
          </span>
        ))}
      </p>
    </section>
  );
}
