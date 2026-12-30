"use client";

import { type ReactNode, useEffect, useState } from "react";
import { allocate, type Cut, type Section, spentSeconds } from "@/lib/allocate";
import { clock, gel, words } from "@/lib/format";
import { linesOf, PACE, savedSec } from "@/lib/script";
import type { Action, Run, Talk } from "@/lib/types";
import { Clock } from "./clock";
import { Trim } from "./trim";

/** Why this section got the number it got. */
export function reason(s: Section, c: Cut, over: boolean, estimated: boolean): string {
  const ran = c.spentSec - s.planSec;
  const pace = estimated
    ? ran > 0 ? `Needs ${words(ran)} more than planned` : "Fits the plan"
    : ran > 0 ? `Ran ${words(ran)} past plan` : "Kept to plan";
  if (!over) return `${pace}.`;
  if (s.locked) return `${pace}. Locked, so nothing is cut.`;
  const most = c.atCap ? " That is the most anyone can lose." : "";
  if (c.ownSec && c.sharedSec)
    return `${pace}. Gives back ${c.ownSec === ran ? "all of it" : words(c.ownSec)}, plus ${words(c.sharedSec)} as a share of the rest.${most}`;
  if (c.ownSec) return `${pace}. Gives back ${c.ownSec === ran ? "all of it" : words(c.ownSec)}.${most}`;
  if (c.sharedSec) return `${pace}. Gives ${words(c.sharedSec)} as a share of the rest.${most}`;
  return `${pace}. Nothing to cut.`;
}

type Props = {
  talk: Talk;
  run: Run;
  me: string;
  busy: boolean;
  act: (a: Action) => Promise<boolean>;
  judge: (id: string) => Promise<boolean>;
  children: ReactNode;
};

export function Result({ talk, run, me, busy, act, judge, children }: Props) {
  const [cap, setCap] = useState(talk.capPct);
  useEffect(() => setCap(talk.capPct), [talk.capPct]);
  const { overSec, cuts, shortSec } = allocate(run.sections, spentSeconds(run), talk.limitSec, talk.capPct);
  const over = overSec > 0;
  const mine = cuts.filter((_, i) => run.sections[i].speaker === me);
  const myCut = mine.reduce((sum, c) => sum + c.spentSec - c.targetSec, 0);
  const locked = run.sections.filter((s) => s.locked).map((s) => s.title || s.speaker);

  return (
    <>
      <h1>
        {!over
          ? overSec === 0
            ? "Right on time"
            : `${run.estimated ? "You'd finish" : "You finished"} with ${clock(-overSec)} to spare`
          : !me
            ? `${run.estimated ? "You'd run" : "You ran"} ${clock(overSec)} over`
            : myCut > 0
              ? `${me}, cut ${words(myCut)}`
              : `${me}, you're fine as you are`}
      </h1>
      {children}
      {run.estimated && <p>Estimated at {PACE} words a minute. A rehearsal will use each speaker's own pace.</p>}
      {shortSec > 0 && (
        <p className="error" role="status">
          Still {words(shortSec)} over. Raise the most anyone can lose
          {locked.length > 0 && `, or unlock ${locked.join(" or ")}`}.
        </p>
      )}
      <ol className="list">
        {run.sections.map((s, i) => {
          const planned = talk.sections.find((t) => t.id === s.id) ?? s;
          const found = savedSec(linesOf(planned), cuts[i].spentSec);
          const cutSec = cuts[i].spentSec - cuts[i].targetSec;
          return (
            <li key={s.id} className={s.speaker === me ? "mine" : ""}>
              <i className="dot" style={{ background: gel(run.sections, s.speaker) }} />
              <div>
                <strong>{s.speaker}</strong>
                <p>{s.title}</p>
                <p>{reason(s, cuts[i], over, run.estimated)}</p>
                {over && (
                  <label className="lock">
                    <input
                      type="checkbox"
                      checked={s.locked}
                      disabled={busy}
                      onChange={(e) => act({ do: "lock", run: run.id, id: s.id, locked: e.target.checked })}
                    />
                    Don't cut this part
                  </label>
                )}
                {s.speaker !== me && planned.script && cutSec > 0 && (
                  <p>{found < cutSec ? `${words(cutSec - found)} still to find in the script.` : "Found enough to leave out."}</p>
                )}
              </div>
              <output>
                {cuts[i].targetSec !== cuts[i].spentSec && <s><Clock sec={cuts[i].spentSec} /></s>}
                <Clock sec={cuts[i].targetSec} />
              </output>
              {s.speaker === me && planned.script && cutSec > 0 && (
                <Trim
                  section={planned}
                  spentSec={cuts[i].spentSec}
                  targetSec={cuts[i].targetSec}
                  onChange={(cuts) => act({ do: "strike", id: s.id, ...cuts })}
                  judge={talk.canJudge ? () => judge(s.id) : null}
                />
              )}
            </li>
          );
        })}
      </ol>
      {over && (
        <label className="cap">
          Nobody loses more than {cap}% of their time
          <input
            type="range"
            min={5}
            max={60}
            step={5}
            value={cap}
            onChange={(e) => setCap(Number(e.target.value))}
            onPointerUp={() => cap !== talk.capPct && act({ do: "cap", capPct: cap })}
            onKeyUp={() => cap !== talk.capPct && act({ do: "cap", capPct: cap })}
          />
        </label>
      )}
      <div className="actions">
        <button className="button" disabled={busy} onClick={() => act({ do: "apply", run: run.id })}>
          Use these times
        </button>
        <button className="button quiet" disabled={busy} onClick={() => act({ do: "close", run: run.id })}>
          Keep the old plan
        </button>
      </div>
    </>
  );
}
