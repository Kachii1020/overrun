import { Start } from "@/components/start";
import { Strip } from "@/components/strip";
import { allocate } from "@/lib/allocate";
import { sampleSections, sampleSpent } from "@/lib/sample";

export default function Home() {
  const { cuts } = allocate(sampleSections, sampleSpent, 600, 30);
  return (
    <main className="page home">
      <p className="brand">Overrun</p>
      <h1>Your talk ran 1:24 over. Who cuts what?</h1>
      <Strip
        limitSec={600}
        parts={sampleSections.map((s, i) => ({
          id: s.id,
          speaker: s.speaker,
          keepSec: cuts[i].targetSec,
          cutSec: cuts[i].spentSec - cuts[i].targetSec,
        }))}
      />
      <p className="lede">
        Time one rehearsal. Everyone gets their own number of seconds to cut and the reason for it. On the day, if
        someone runs late, the time that remains is split again while they are still talking.
      </p>
      <Start />
    </main>
  );
}
