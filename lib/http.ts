import "server-only";
import { BadRequest } from "./validate";

export const json = (data: unknown, status = 200) =>
  Response.json(data, { status, headers: { "cache-control": "no-store" } });

export const notFound = () => json({ error: "This talk doesn't exist. Check the link." }, 404);

export async function handle(work: () => Promise<Response>): Promise<Response> {
  try {
    return await work();
  } catch (error) {
    if (error instanceof BadRequest || error instanceof SyntaxError) return json({ error: error.message }, 400);
    console.error(error);
    return json({ error: "The server couldn't do that. Try again in a moment." }, 500);
  }
}
