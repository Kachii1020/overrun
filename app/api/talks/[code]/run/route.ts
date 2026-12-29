import { handle, json, notFound } from "@/lib/http";
import { act, getTalk } from "@/lib/talks";

export const POST = (request: Request, { params }: { params: Promise<{ code: string }> }) =>
  handle(async () => {
    const { code } = await params;
    if (!/^[a-z0-9]{12}$/.test(code)) return notFound();
    await act(code, await request.json());
    const talk = await getTalk(code);
    return talk ? json(talk) : notFound();
  });
