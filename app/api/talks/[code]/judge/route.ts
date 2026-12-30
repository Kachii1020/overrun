import { handle, json, notFound } from "@/lib/http";
import { canJudge, judge } from "@/lib/judge";
import { getTalk, saveJudgement } from "@/lib/talks";
import { BadRequest } from "@/lib/validate";

export const POST = (request: Request, { params }: { params: Promise<{ code: string }> }) =>
  handle(async () => {
    const { code } = await params;
    const id = (await request.json())?.id;
    const talk = await getTalk(code);
    const section = talk?.sections.find((s) => s.id === id);
    if (!talk || !section) return notFound();
    if (!canJudge()) throw new BadRequest("Suggestions are switched off.");
    if (!section.script) throw new BadRequest("This part has no script yet.");
    if (!section.judged) {
      const judged = await judge(section.script).catch((error) => {
        if (error instanceof BadRequest) throw error;
        console.error(error);
        throw new BadRequest("No suggestion this time. Try again, or tap the sentences you'll leave out.");
      });
      await saveJudgement(code, id, section.script, judged);
    }
    return json(await getTalk(code));
  });
