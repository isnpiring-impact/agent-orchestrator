import { isAuthed, unauthorized } from "./auth";

type Handler = (req: Request) => Promise<Response>;

// Auth + error handling for every protected route.
export const guard = (h: Handler): Handler => async (req) => {
  if (!isAuthed(req)) return unauthorized();
  try {
    return await h(req);
  } catch (e) {
    return Response.json({ error: e instanceof Error ? e.message : "Server error" }, { status: 500 });
  }
};

export const bad = (msg: string, status = 400) => Response.json({ error: msg }, { status });
export const readJson = async (req: Request): Promise<Record<string, unknown>> => {
  try {
    const v = await req.json();
    return v && typeof v === "object" ? (v as Record<string, unknown>) : {};
  } catch {
    return {};
  }
};
export const str = (v: unknown) => (typeof v === "string" ? v.trim() : "");
