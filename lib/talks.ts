import "server-only";
import { randomInt } from "node:crypto";
import { allocate, type Section, spentSeconds } from "./allocate";
import { query } from "./db";
import { canJudge } from "./judge";
import { estimate, settle } from "./script";
import { sampleSections, sampleSpent, sampleTitle } from "./sample";
import type { Judgement } from "./shorten";
import type { Action, Draft, Run, Talk } from "./types";
import { BadRequest } from "./validate";

const LETTERS = "abcdefghijkmnpqrstuvwxyz23456789";
const newCode = () => Array.from({ length: 12 }, () => LETTERS[randomInt(LETTERS.length)]).join("");

type RunRow = {
  id: string;
  kind: Run["kind"];
  speed: number;
  sections: Section[];
  marks: number[];
  elapsed: number;
  total_sec: string | null;
  settled: boolean;
  estimated: boolean;
};

const RUN = `id, kind, speed, sections, marks, settled, estimated, total_sec,
  (extract(epoch from clock_timestamp() - started_at) * speed)::float8 as elapsed`;

const toRun = (r: RunRow): Run => ({
  id: r.id,
  kind: r.kind,
  estimated: r.estimated,
  speed: r.speed,
  sections: r.sections,
  marks: r.marks,
  elapsedSec: r.elapsed,
  totalSec: r.total_sec === null ? null : Number(r.total_sec),
  settled: r.settled,
});

/** SQL that sets `locked` to $4 on the section whose id is $3. */
const LOCK = (column: string) => `(
  select jsonb_agg(case when s->>'id' = $3 then jsonb_set(s, '{locked}', to_jsonb($4::boolean)) else s end order by n)
  from jsonb_array_elements(${column}) with ordinality as e(s, n))`;

/** SQL for the sections without their scripts and all that hangs on them, which runs don't need and shouldn't be compared by. */
const BARE = (column: string) => `(
  select jsonb_agg(s - '{script,struck,shortened,kept,judged}'::text[] order by n) from jsonb_array_elements(${column}) with ordinality as e(s, n))`;

/** Keeps a runaway script from filling the free database. */
async function checkRoom() {
  const [{ n }] = await query<{ n: number }>(
    `select count(*)::int as n from talks where created_at > now() - interval '1 hour'`,
  );
  if (n >= 600) throw new BadRequest("Too many talks were created in the last hour. Try again later.");
}

export async function createTalk(draft: Draft): Promise<string> {
  await checkRoom();
  const code = newCode();
  await query(
    `insert into talks (code, title, limit_sec, cap_pct, sections) values ($1, $2, $3, $4, $5)`,
    [code, draft.title, draft.limitSec, draft.capPct, JSON.stringify(draft.sections)],
  );
  return code;
}

/** The second each part begins, and the whole length. */
const timeline = (spent: number[]) => ({
  marks: spent.map((_, i) => spent.slice(0, i).reduce((a, b) => a + b, 0)),
  total: spent.reduce((a, b) => a + b, 0),
});

/** A fresh copy of the sample team, with one rehearsal already recorded. */
export async function createSample(): Promise<string> {
  await checkRoom();
  const code = newCode();
  const { marks, total } = timeline(sampleSpent);
  await query(
    `with t as (
       insert into talks (code, title, limit_sec, sections, is_sample) values ($1, $2, 600, $3, true) returning id
     )
     insert into runs (talk_id, kind, sections, marks, total_sec) select id, 'rehearsal', $3, $4, $5 from t`,
    [code, sampleTitle, JSON.stringify(sampleSections), JSON.stringify(marks), total],
  );
  return code;
}

export async function getTalk(code: string): Promise<Talk | null> {
  if (!/^[a-z0-9]{12}$/.test(code)) return null;
  const [t] = await query<{
    id: string;
    title: string;
    limit_sec: number;
    cap_pct: number;
    sections: Section[];
    is_sample: boolean;
    version: number;
  }>(`select * from talks where code = $1`, [code]);
  if (!t) return null;
  const rows = await query<RunRow>(
    `select ${RUN} from runs where talk_id = $1 order by started_at desc limit 20`,
    [t.id],
  );
  const runs = rows.map(toRun);
  const finished = runs.filter((r) => r.totalSec !== null);
  return {
    code,
    title: t.title,
    limitSec: t.limit_sec,
    capPct: t.cap_pct,
    sections: t.sections,
    isSample: t.is_sample,
    canJudge: canJudge(),
    version: t.version,
    open: runs.find((r) => r.totalSec === null) ?? null,
    last: finished[0] && !finished[0].settled ? finished[0] : null,
    history: finished.filter((r) => r.kind === "rehearsal" && !r.estimated).map((r) => Math.round(r.totalSec ?? 0)).reverse(),
  };
}

/** Save an edited plan. A stale version means a teammate saved first. */
export async function saveTalk(code: string, version: number, d: Draft): Promise<"saved" | "stale"> {
  const rows = await query(
    `with old as (
       select id, sections from talks where code = $1 and version = $2
         and not exists (select 1 from runs where talk_id = talks.id and total_sec is null)
     ), moved_on as (
       update runs set settled = true from old where talk_id = old.id and ${BARE("old.sections")} <> ${BARE("$6::jsonb")}
     )
     update talks set title = $3, limit_sec = $4, cap_pct = $5, sections = $6, version = version + 1
     from old where talks.id = old.id returning talks.id`,
    [code, version, d.title, d.limitSec, d.capPct, JSON.stringify(d.sections)],
  );
  return rows.length ? "saved" : "stale";
}

/** Keep the model's judgements, unless the script changed while it was reading. */
export async function saveJudgement(code: string, id: string, script: string, judged: Judgement[]): Promise<void> {
  await query(
    `update talks set version = version + 1, sections = (
       select jsonb_agg(
         case when s->>'id' = $2 and s->>'script' = $3 then jsonb_set(s, '{judged}', $4::jsonb) else s end order by n)
       from jsonb_array_elements(sections) with ordinality as e(s, n))
     where code = $1`,
    [code, id, script, JSON.stringify(judged)],
  );
}

const isPositions = (list: unknown) =>
  Array.isArray(list) && list.length <= 1000 && list.every((n) => Number.isInteger(n) && n >= 0);

export async function act(code: string, a: Action): Promise<void> {
  const byCode = `(select id from talks where code = $1)`;
  switch (a.do) {
    case "start":
      if (a.kind !== "rehearsal" && a.kind !== "live") throw new BadRequest("Unknown kind of run.");
      // Two people tapping start at once share one run.
      await query(
        `insert into runs (talk_id, kind, speed, sections)
         select id, $2, case when is_sample and $3 then 10 else 1 end, ${BARE("sections")} from talks where code = $1
         on conflict (talk_id) where total_sec is null do nothing`,
        [code, a.kind, a.fast === true],
      );
      return;
    case "estimate": {
      const talk = await getTalk(code);
      if (!talk) return;
      if (!talk.sections.some((s) => s.script)) throw new BadRequest("Add a script to at least one part first.");
      const { marks, total } = timeline(estimate(talk.sections));
      // Only for the plan it was worked out from, and never over a run in progress.
      await query(
        `insert into runs (talk_id, kind, estimated, sections, marks, total_sec)
         select id, 'rehearsal', true, ${BARE("sections")}, $3, $4 from talks
         where code = $1 and version = $2 and not exists (select 1 from runs where talk_id = talks.id and total_sec is null)`,
        [code, talk.version, JSON.stringify(marks), total],
      );
      return;
    }
    case "next":
      // `from` is the section the tapper saw, so a double tap moves on only once.
      // A listening phone needs a few words to be sure, so it says how long ago the change was.
      await query(
        `with now_at as (
           select id, greatest(
             (marks->>-1)::numeric,
             (extract(epoch from clock_timestamp() - started_at) * speed - $4::float8 * speed)::numeric(10, 2)
           ) as at
           from runs where id::text = $2 and talk_id = ${byCode}
         )
         update runs set
           marks = case when $3 + 1 < jsonb_array_length(sections) then marks || to_jsonb(at) else marks end,
           total_sec = case when $3 + 1 < jsonb_array_length(sections) then null else at end
         from now_at
         where runs.id = now_at.id and total_sec is null and jsonb_array_length(marks) = $3::int + 1`,
        [code, a.run, a.from, Math.min(15, Math.max(0, Number(a.agoSec) || 0))],
      );
      return;
    case "stop":
      await query(`delete from runs where id::text = $2 and total_sec is null and talk_id = ${byCode}`, [code, a.run]);
      return;
    case "lock":
      // Locks live on the rehearsal and the plan, so the whole team sees the same numbers.
      await query(
        `with r as (
           update runs set sections = ${LOCK("sections")}
           where id::text = $2 and not settled and talk_id = ${byCode} returning talk_id
         )
         update talks set sections = ${LOCK("sections")}, version = version + 1 from r where talks.id = r.talk_id`,
        [code, a.run, a.id, a.locked === true],
      );
      return;
    case "strike":
      if (![a.struck, a.shortened, a.kept].every(isPositions)) throw new BadRequest("Couldn't read which sentences to cut.");
      await query(
        `update talks set version = version + 1, sections = (
           select jsonb_agg(case when s->>'id' = $2 then s || $3::jsonb else s end order by n)
           from jsonb_array_elements(sections) with ordinality as e(s, n))
         where code = $1`,
        [code, a.id, JSON.stringify({ struck: a.struck, shortened: a.shortened, kept: a.kept })],
      );
      return;
    case "cap":
      if (!Number.isInteger(a.capPct) || a.capPct < 5 || a.capPct > 60)
        throw new BadRequest("The most anyone can lose must be from 5 to 60 percent.");
      await query(`update talks set cap_pct = $2, version = version + 1 where code = $1`, [code, a.capPct]);
      return;
    case "apply": {
      const talk = await getTalk(code);
      const run = talk?.last;
      if (!talk || !run || run.id !== a.run || run.kind !== "rehearsal") return; // a teammate got there first
      const { cuts } = allocate(run.sections, spentSeconds(run), talk.limitSec, talk.capPct);
      const next = run.sections.map((s, i) => {
        const planned = talk.sections.find((t) => t.id === s.id) ?? s;
        return { ...s, planSec: Math.max(1, cuts[i].targetSec), ...settle(planned) };
      });
      await query(
        `with used as (
           update runs set settled = true where id = $2 and not settled returning talk_id
         )
         update talks set sections = $3, version = version + 1 from used
         where talks.id = used.talk_id and talks.code = $1`,
        [code, run.id, JSON.stringify(next)],
      );
      return;
    }
    case "close":
      // Marks belong to the cut that was just turned down.
      await query(
        `with r as (
           update runs set settled = true where id::text = $2 and total_sec is not null and talk_id = ${byCode}
           returning talk_id
         )
         update talks set version = version + 1, sections = (
           select jsonb_agg(s - '{struck,shortened,kept}'::text[] order by n) from jsonb_array_elements(sections) with ordinality as e(s, n))
         from r where talks.id = r.talk_id`,
        [code, a.run],
      );
      return;
    default:
      throw new BadRequest("Unknown action.");
  }
}
