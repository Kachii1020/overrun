"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { api } from "@/lib/client";
import { PlanForm } from "./plan-form";

const blank = {
  title: "",
  limitSec: 600,
  capPct: 30,
  sections: [1, 2, 3].map((n) => ({ id: `s${n}`, speaker: "", title: "", planSec: 200, locked: false })),
};

export function Start() {
  const router = useRouter();
  const [own, setOwn] = useState(false);
  const [sending, setSending] = useState(false);
  const [opening, open] = useTransition();
  const busy = sending || opening;
  const [error, setError] = useState("");

  async function create(body: unknown) {
    setSending(true);
    setError("");
    try {
      const { code } = await api<{ code: string }>("/api/talks", "POST", body);
      open(() => router.push(`/t/${code}`));
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setSending(false);
    }
  }

  if (own)
    return (
      <section className="own">
        <h2>Your talk</h2>
        <PlanForm draft={blank} busy={busy} error={error} action="Create talk" onSave={create} onCancel={() => setOwn(false)} />
      </section>
    );
  return (
    <div className="actions">
      <button className="button" disabled={busy} onClick={() => create({ sample: true })}>
        {busy ? "Opening the sample team" : "Try it with a sample team"}
      </button>
      <button className="button quiet" disabled={busy} onClick={() => setOwn(true)}>
        Start your own talk
      </button>
      {error && <p className="error" role="alert">{error}</p>}
    </div>
  );
}
