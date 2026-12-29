import { handle, json } from "@/lib/http";
import { createSample, createTalk } from "@/lib/talks";
import { parseDraft } from "@/lib/validate";

export const POST = (request: Request) =>
  handle(async () => {
    const body = await request.json();
    const code = body?.sample === true ? await createSample() : await createTalk(parseDraft(body));
    return json({ code }, 201);
  });
