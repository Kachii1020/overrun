"use client";

import { useState } from "react";
import { clock, parseClock } from "@/lib/format";
import type { Draft } from "@/lib/types";

type Props = {
  draft: Draft;
  action: string;
  busy: boolean;
  error: string;
  onSave: (draft: Draft) => void;
  onCancel: () => void;
};

export function PlanForm({ draft, action, busy, error, onSave, onCancel }: Props) {
  const [title, setTitle] = useState(draft.title);
  const [limit, setLimit] = useState(clock(draft.limitSec));
  const [rows, setRows] = useState(() => draft.sections.map((s) => ({ ...s, time: clock(s.planSec) })));
  const [problem, setProblem] = useState("");

  const set = (i: number, change: Partial<(typeof rows)[number]>) =>
    setRows(rows.map((r, j) => (j === i ? { ...r, ...change } : r)));
  const move = (i: number, by: number) => {
    const next = [...rows];
    [next[i], next[i + by]] = [next[i + by], next[i]];
    setRows(next);
  };

  const planned = rows.reduce((sum, r) => sum + (parseClock(r.time) ?? 0), 0);
  const limitSec = parseClock(limit);
  const gap = limitSec === null ? null : limitSec - planned;

  function submit(event: React.FormEvent) {
    event.preventDefault();
    if (limitSec === null || limitSec < 60) return setProblem("Write the time limit as minutes and seconds, like 10:00.");
    const bad = rows.find((r) => !parseClock(r.time));
    if (bad) return setProblem(`Write ${bad.speaker || "each speaker"}'s time as minutes and seconds, like 2:30.`);
    setProblem("");
    onSave({
      title,
      limitSec,
      capPct: draft.capPct,
      sections: rows.map(({ time, ...r }) => ({ ...r, planSec: parseClock(time)! })),
    });
  }

  return (
    <form className="plan-form" onSubmit={submit}>
      <div className="pair">
        <label>
          Talk
          <input value={title} onChange={(e) => setTitle(e.target.value)} required maxLength={80} placeholder="Final pitch" />
        </label>
        <label className="short">
          Time limit
          <input value={limit} onChange={(e) => setLimit(e.target.value)} required inputMode="text" />
        </label>
      </div>
      <ol className="rows">
        {rows.map((r, i) => (
          <li key={r.id}>
            <label>
              Speaker
              <input value={r.speaker} onChange={(e) => set(i, { speaker: e.target.value })} required maxLength={30} />
            </label>
            <label className="short">
              Time
              <input value={r.time} onChange={(e) => set(i, { time: e.target.value })} required />
            </label>
            <label className="wide">
              What they cover
              <input value={r.title} onChange={(e) => set(i, { title: e.target.value })} maxLength={60} />
            </label>
            <label className="wide">
              Script or notes
              <textarea
                value={r.script ?? ""}
                onChange={(e) => set(i, { script: e.target.value })}
                maxLength={4000}
                rows={3}
              />
            </label>
            <div className="row-tools">
              <button type="button" disabled={i === 0} onClick={() => move(i, -1)} aria-label={`Move part ${i + 1} up`}>
                Up
              </button>
              <button
                type="button"
                disabled={i === rows.length - 1}
                onClick={() => move(i, 1)}
                aria-label={`Move part ${i + 1} down`}
              >
                Down
              </button>
              <button
                type="button"
                disabled={rows.length === 1}
                onClick={() => setRows(rows.filter((_, j) => j !== i))}
                aria-label={`Remove part ${i + 1}`}
              >
                Remove
              </button>
            </div>
          </li>
        ))}
      </ol>
      <p>With scripts, you can see who has to cut what before you rehearse, and which sentences to drop. With one for every part, a phone can listen and switch speakers by itself.</p>
      <button
        type="button"
        className="link"
        disabled={rows.length >= 20}
        onClick={() =>
          setRows([...rows, { id: crypto.randomUUID(), speaker: "", title: "", planSec: 120, locked: false, time: "2:00" }])
        }
      >
        Add a part
      </button>
      {gap !== null && gap !== 0 && (
        <p className="gap">
          {gap > 0 ? `${clock(gap)} of the limit is unplanned.` : `The plan is ${clock(-gap)} longer than the limit.`}
        </p>
      )}
      {(problem || error) && <p className="error" role="alert">{problem || error}</p>}
      <div className="actions">
        <button className="button" disabled={busy}>{action}</button>
        <button type="button" className="button quiet" onClick={onCancel}>Cancel</button>
      </div>
    </form>
  );
}
