import type { Section } from "./allocate";

/** A made-up team whose last rehearsal ran 11:24 against a 10:00 limit. */
export const sampleSections: Section[] = [
  { id: "s1", speaker: "Mina", title: "Why night buses fail", planSec: 120, locked: false },
  { id: "s2", speaker: "Ken", title: "What riders told us", planSec: 180, locked: false },
  { id: "s3", speaker: "Sofia", title: "Live demo", planSec: 180, locked: true },
  { id: "s4", speaker: "Tomas", title: "Cost and next steps", planSec: 120, locked: false },
];
export const sampleSpent = [155, 200, 205, 124];
export const sampleTitle = "Night Bus: final pitch";
