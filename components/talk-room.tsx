"use client";

import { useEffect, useState } from "react";
import { allocate, spentSeconds } from "@/lib/allocate";
import { clock, gel } from "@/lib/format";
import type { Talk } from "@/lib/types";
import { useTalk } from "@/lib/use-talk";
import { Clock } from "./clock";
import { Finished } from "./finished";
import { PlanForm } from "./plan-form";
import { Result } from "./result";
import { RunView } from "./run-view";
import { Strip, type Part } from "./strip";

function stripParts(talk: Talk): Part[] {
  const run = talk.last?.kind === "rehearsal" ? talk.last : null;
  if (!run) return talk.sections.map((s) => ({ id: s.id, speaker: s.speaker, keepSec: s.planSec, cutSec: 0 }));
  const { cuts } = allocate(run.sections, spentSeconds(run), talk.limitSec, talk.capPct);
  return run.sections.map((s, i) => ({
    id: s.id,
    speaker: s.speaker,
    keepSec: cuts[i].targetSec,
    cutSec: cuts[i].spentSec - cuts[i].targetSec,
  }));
}

export function TalkRoom({ initial }: { initial: Talk }) {
  const { talk, readAt, busy, error, offline, act, judge, save } = useTalk(initial);
  const [me, setMe] = useState("");
  const [editing, setEditing] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [copied, setCopied] = useState(false);
  const key = `overrun:${talk.code}`;
  useEffect(() => setMe(localStorage.getItem(key) ?? ""), [key]);

  const speakers = [...new Set(talk.sections.map((s) => s.speaker))];
  const who = speakers.includes(me) ? me : "";
  const pick = (name: string) => {
    setMe(name);
    localStorage.setItem(key, name);
  };

  async function share() {
    const url = location.href;
    if (navigator.share && matchMedia("(pointer: coarse)").matches) {
      await navigator.share({ title: talk.title, url }).catch(() => {});
      return;
    }
    await navigator.clipboard.writeText(url);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  const notes = (
    <>
      {offline && <p className="error" role="status">Not connected. Trying again.</p>}
      {error && <p className="error" role="alert">{error}</p>}
    </>
  );

  if (talk.open)
    return (
      <RunView key={talk.open.id} talk={talk} run={talk.open} readAt={readAt} me={who} busy={busy} act={act} playing={playing}>
        {notes}
      </RunView>
    );

  const planned = talk.sections.reduce((sum, s) => sum + s.planSec, 0);
  const spare = talk.limitSec - planned;
  const start = (kind: "rehearsal" | "live", fast = false) => act({ do: "start", kind, fast });

  return (
    <main className="page">
      <header className="bar">
        <a className="brand" href="/">Overrun</a>
        <button className="link" onClick={share}>{copied ? "Link copied" : "Share with the team"}</button>
      </header>
      <p className="talk-title">{talk.title}</p>

      {editing ? (
        <>
          <h1>Edit the plan</h1>
          <PlanForm
            draft={talk}
            action="Save plan"
            busy={busy}
            error={error}
            onCancel={() => setEditing(false)}
            onSave={async (d) => (await save(d)) && setEditing(false)}
          />
        </>
      ) : (
        <>
          {talk.last?.kind === "rehearsal" ? (
            <Result talk={talk} run={talk.last} me={who} busy={busy} act={act} judge={judge}>
              <Strip parts={stripParts(talk)} limitSec={talk.limitSec} />
              <Who speakers={speakers} me={who} sections={talk.sections} pick={pick} />
            </Result>
          ) : talk.last ? (
            <Finished talk={talk} run={talk.last} busy={busy} act={act} />
          ) : (
            <>
              <h1>
                {spare === 0
                  ? `The plan fits ${clock(talk.limitSec)} exactly`
                  : spare > 0
                    ? `The plan fits with ${clock(spare)} to spare`
                    : `The plan is ${clock(-spare)} too long`}
              </h1>
              <Strip parts={stripParts(talk)} limitSec={talk.limitSec} />
              <Who speakers={speakers} me={who} sections={talk.sections} pick={pick} />
              <ol className="list">
                {talk.sections.map((s) => (
                  <li key={s.id} className={s.speaker === who ? "mine" : ""}>
                    <i className="dot" style={{ background: gel(talk.sections, s.speaker) }} />
                    <div>
                      <strong>{s.speaker}</strong>
                      <p>{s.title}</p>
                    </div>
                    <output><Clock sec={s.planSec} /></output>
                  </li>
                ))}
              </ol>
              {talk.history.length > 0 && (
                <p className="history">Rehearsals so far: {talk.history.map(clock).join(", ")}</p>
              )}
              <div className="actions">
                {talk.isSample && (
                  <button className="button" disabled={busy} onClick={() => (setPlaying(true), start("live", true))}>
                    Watch them live at 10 times speed
                  </button>
                )}
                <button
                  className={talk.isSample ? "button quiet" : "button"}
                  disabled={busy}
                  onClick={() => start("rehearsal")}
                >
                  Start a rehearsal
                </button>
                {!talk.isSample && talk.sections.some((s) => s.script) && (
                  <button className="button quiet" disabled={busy} onClick={() => act({ do: "estimate" })}>
                    Estimate from the scripts
                  </button>
                )}
                {!talk.isSample && (
                  <button className="button quiet" disabled={busy} onClick={() => start("live")}>Go live</button>
                )}
                <button className="link" onClick={() => setEditing(true)}>Edit the plan</button>
              </div>
            </>
          )}
          {notes}
        </>
      )}
    </main>
  );
}

function Who(props: { speakers: string[]; me: string; sections: Talk["sections"]; pick: (name: string) => void }) {
  return (
    <fieldset className="who">
      <legend>Who are you?</legend>
      {["", ...props.speakers].map((name) => (
        <label key={name} style={name ? { background: gel(props.sections, name) } : undefined}>
          <input type="radio" name="who" checked={props.me === name} onChange={() => props.pick(name)} />
          {name || "Whole team"}
        </label>
      ))}
    </fieldset>
  );
}
