import { authUser, unauthorized, type User } from "./auth";

type Handler = (req: Request, user: User) => Promise<Response>;

// Auth + error handling for every protected route.
export const guard = (h: Handler) => async (req: Request): Promise<Response> => {
  const user = await authUser(req);
  if (!user) return unauthorized(req);
  try {
    return await h(req, user);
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
