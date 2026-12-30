import type { Talk } from "./types";

export class ApiError extends Error {
  constructor(message: string, readonly talk?: Talk) {
    super(message);
  }
}

export async function api<T>(path: string, method = "GET", body?: unknown, patienceMs = 10_000): Promise<T> {
  let response: Response;
  try {
    response = await fetch(path, {
      method,
      headers: body ? { "content-type": "application/json" } : undefined,
      body: body ? JSON.stringify(body) : undefined,
      signal: AbortSignal.timeout(patienceMs),
    });
  } catch {
    throw new ApiError("No connection. Check the network and try again.");
  }
  const data = await response.json().catch(() => null);
  if (!response.ok) throw new ApiError(data?.error ?? "The server couldn't do that. Try again in a moment.", data?.talk);
  return data as T;
}
