"use client";

import { useEffect, useState } from "react";
import { words } from "@/lib/format";
import { sentencesOf, struckSec } from "@/lib/script";

type Props = {
  script: string;
  struck: number[];
  spentSec: number;
  cutSec: number;
  onChange: (struck: number[]) => unknown;
};

/** Turns "cut 43 seconds" into sentences to leave out. */
export function Trim({ script, struck, spentSec, cutSec, onChange }: Props) {
  // Show the tap at once; the server's answer replaces it.
  const [marks, setMarks] = useState(struck);
  const saved = struck.join();
  useEffect(() => setMarks(saved ? saved.split(",").map(Number) : []), [saved]);
  const found = struckSec(script, marks, spentSec);

  function toggle(i: number) {
    const next = marks.includes(i) ? marks.filter((n) => n !== i) : [...marks, i].sort((a, b) => a - b);
    setMarks(next);
    onChange(next);
  }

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
      <p>
        {sentencesOf(script).map((s, i) => (
          <span key={i}>
            <button aria-pressed={marks.includes(i)} onClick={() => toggle(i)}>{s.trim()}</button>{" "}
          </span>
        ))}
      </p>
    </section>
  );
}
