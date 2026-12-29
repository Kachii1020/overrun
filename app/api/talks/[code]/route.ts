import { handle, json, notFound } from "@/lib/http";
import { getTalk, saveTalk } from "@/lib/talks";
import { parseDraft } from "@/lib/validate";

type Context = { params: Promise<{ code: string }> };

export const GET = (_: Request, { params }: Context) =>
  handle(async () => {
    const talk = await getTalk((await params).code);
    return talk ? json(talk) : notFound();
  });

export const PUT = (request: Request, { params }: Context) =>
  handle(async () => {
    const { code } = await params;
    const body = await request.json();
    const result = await saveTalk(code, Number(body?.version), parseDraft(body));
    const talk = await getTalk(code);
    if (!talk) return notFound();
    if (result === "stale")
      return json({ error: "A teammate changed this plan first. Here is their version.", talk }, 409);
    return json(talk);
  });
