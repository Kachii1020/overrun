import { spentSeconds } from "@/lib/allocate";
import { clock, gel } from "@/lib/format";
import type { Action, Run, Talk } from "@/lib/types";
import { Clock } from "./clock";
import { Strip } from "./strip";

type Props = { talk: Talk; run: Run; busy: boolean; act: (a: Action) => Promise<boolean> };

export function Finished({ talk, run, busy, act }: Props) {
  const spent = spentSeconds(run);
  const total = Math.round(run.totalSec ?? 0);
  const gap = talk.limitSec - total;
  return (
    <>
      <h1>{gap >= 0 ? `Done in ${clock(total)}, inside the limit` : `Done in ${clock(total)}, ${clock(-gap)} over`}</h1>
      <Strip
        limitSec={talk.limitSec}
        parts={run.sections.map((s, i) => ({ id: s.id, speaker: s.speaker, keepSec: spent[i], cutSec: 0 }))}
      />
      <ol className="list">
        {run.sections.map((s, i) => (
          <li key={s.id}>
            <i className="dot" style={{ background: gel(run.sections, s.speaker) }} />
            <div>
              <strong>{s.speaker}</strong>
              <p>Planned {clock(s.planSec)}</p>
            </div>
            <output><Clock sec={spent[i]} /></output>
          </li>
        ))}
      </ol>
      <div className="actions">
        <button className="button" disabled={busy} onClick={() => act({ do: "close", run: run.id })}>
          Back to the plan
        </button>
      </div>
    </>
  );
}
