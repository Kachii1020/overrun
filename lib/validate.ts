import type { Section } from "./allocate";
import type { Draft } from "./types";

export class BadRequest extends Error {}

const text = (value: unknown, name: string, max: number, required = true): string => {
  const s = typeof value === "string" ? value.trim() : "";
  if (required && !s) throw new BadRequest(`${name} is empty.`);
  if (s.length > max) throw new BadRequest(`${name} is longer than ${max} characters.`);
  return s;
};

const whole = (value: unknown, name: string, min: number, max: number): number => {
  if (typeof value !== "number" || !Number.isInteger(value) || value < min || value > max)
    throw new BadRequest(`${name} must be a whole number from ${min} to ${max}.`);
  return value;
};

export function parseDraft(body: unknown): Draft {
  const b = (body ?? {}) as Record<string, unknown>;
  if (!Array.isArray(b.sections) || b.sections.length < 1 || b.sections.length > 20)
    throw new BadRequest("A talk needs between 1 and 20 parts.");
  const sections: Section[] = b.sections.map((raw, i) => {
    const s = (raw ?? {}) as Record<string, unknown>;
    return {
      id: `s${i + 1}`,
      speaker: text(s.speaker, `Speaker ${i + 1}`, 30),
      title: text(s.title, `Part ${i + 1}`, 60, false),
      planSec: whole(s.planSec, `Time for part ${i + 1} in seconds`, 1, 7200),
      locked: s.locked === true,
      script: text(s.script, `Script ${i + 1}`, 4000, false),
    };
  });
  return {
    title: text(b.title, "The title", 80),
    limitSec: whole(b.limitSec, "The time limit in seconds", 60, 7200),
    capPct: whole(b.capPct ?? 30, "The most anyone can lose, in percent", 5, 60),
    sections,
  };
}
