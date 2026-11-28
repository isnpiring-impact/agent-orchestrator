import { hashKey, userIdForKey } from "@/lib/keys";
import { CODE_TTL, SCOPE, originOf, readClient, sign } from "@/lib/oauth";

export const dynamic = "force-dynamic";

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
const HEADERS = {
  "Content-Type": "text/html; charset=utf-8",
  "Cache-Control": "no-store",
  "Referrer-Policy": "no-referrer",
  "X-Frame-Options": "DENY",
  "Content-Security-Policy": "default-src 'none'; style-src 'unsafe-inline'; img-src 'self'; frame-ancestors 'none'; base-uri 'none'",
};
const FIELDS = ["client_id", "redirect_uri", "state", "code_challenge", "code_challenge_method", "scope", "resource"] as const;
type P = Record<(typeof FIELDS)[number], string>;

function page(body: string, status = 200) {
  return new Response(
    `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Connect to Agent Orchestra</title><style>
body{margin:0;min-height:100vh;display:grid;place-items:center;padding:20px;background:#f5efe0;color:#111;font:16px/1.5 system-ui,-apple-system,Segoe UI,Roboto,sans-serif}
.c{width:100%;max-width:440px;background:#fffaf0;border:2px solid #111;border-radius:16px;padding:28px;box-shadow:5px 5px 0 #111}
.b{display:flex;align-items:center;gap:8px;font-weight:800;font-size:1.1rem;margin-bottom:14px}.b img{border-radius:6px}.b span{color:#cc5500}
h1{font-size:1.35rem;margin:0 0 8px;letter-spacing:-.02em}p{margin:0 0 14px;color:#4a4540;font-size:.95rem}
label{display:block;font-weight:700;font-size:.85rem;margin:14px 0 6px}
input[type=password]{width:100%;box-sizing:border-box;font:inherit;padding:10px 12px;border:2px solid #111;border-radius:10px;background:#fff}
input:focus,button:focus-visible{outline:3px solid #cc5500;outline-offset:2px}
button{margin-top:16px;width:100%;font:inherit;font-weight:700;padding:12px;border:2px solid #111;border-radius:999px;background:#cc5500;color:#fff;cursor:pointer;box-shadow:3px 3px 0 #111}
.e{color:#a32100;font-weight:700}.s{font-size:.8rem;color:#4a4540}code{background:#ece3cd;padding:1px 5px;border-radius:5px;word-break:break-all}
</style></head><body><main class="c"><div class="b"><img src="/logo.svg" alt="" width="26" height="26">Agent <span>Orchestra</span></div>${body}</main></body></html>`,
    { status, headers: HEADERS },
  );
}

// Check the request is a valid authorization request from a registered client. Returns an error string, or the client.
function check(p: P) {
  const client = p.client_id ? readClient(p.client_id) : null;
  if (!client) return { error: "This app is not registered with the hub. Remove it and add it again so it can register." };
  if (!client.uris.includes(p.redirect_uri)) return { error: "The redirect address does not match what the app registered." };
  if (p.code_challenge_method !== "S256" || !p.code_challenge) return { error: "The app did not send a PKCE challenge (S256). It cannot connect safely." };
  return { client };
}

function form(p: P, name: string, host: string, error = "") {
  const hidden = FIELDS.map((f) => `<input type="hidden" name="${f}" value="${esc(p[f])}">`).join("");
  return page(`<h1>Connect ${esc(name)}?</h1>
<p><b>${esc(name)}</b> wants to read and update your Agent Orchestra board: check in, list, claim and finish tasks, and hand work to other agents. It will send you back to <code>${esc(host)}</code>.</p>
<form method="post" action="/oauth/authorize">${hidden}
<label for="k">Your personal API key</label>
<input id="k" name="api_key" type="password" autocomplete="off" required autofocus placeholder="ao_...">
${error ? `<p class="e" role="alert">${esc(error)}</p>` : ""}
<button type="submit">Allow access</button></form>
<p class="s" style="margin-top:14px">Find your key in the dashboard under <b>Connect</b>. It goes to this site only, in the request body, never in a URL. The app gets a token that lasts 1 hour and renews for up to 14 days. Rotating your key revokes it.</p>`, error ? 401 : 200);
}

const fromObj = (get: (k: string) => string | null): P => Object.fromEntries(FIELDS.map((f) => [f, get(f) ?? ""])) as P;

export async function GET(req: Request) {
  const u = new URL(req.url);
  const p = fromObj((k) => u.searchParams.get(k));
  if (u.searchParams.get("response_type") !== "code") return page(`<h1>Cannot connect</h1><p class="e">This request must use response_type=code.</p>`, 400);
  const c = check(p);
  if ("error" in c) return page(`<h1>Cannot connect</h1><p class="e">${esc(c.error!)}</p>`, 400);
  return form(p, c.client!.name, new URL(p.redirect_uri).host || p.redirect_uri);
}

export async function POST(req: Request) {
  const f = await req.formData();
  const p = fromObj((k) => (typeof f.get(k) === "string" ? (f.get(k) as string) : null));
  const c = check(p);
  if ("error" in c) return page(`<h1>Cannot connect</h1><p class="e">${esc(c.error!)}</p>`, 400);
  const host = new URL(p.redirect_uri).host || p.redirect_uri;
  const key = typeof f.get("api_key") === "string" ? (f.get("api_key") as string).trim() : "";
  const uid = key ? await userIdForKey(key) : null;
  if (!uid) return form(p, c.client!.name, host, "That key was not recognised. Copy it again from the dashboard, Connect tab.");

  // Stateless single-purpose code, bound to this client, redirect and PKCE challenge, valid for 60 seconds.
  const code = sign("code", { uid, kh: hashKey(key).slice(0, 16), cid: p.client_id, ru: p.redirect_uri, cc: p.code_challenge, sc: p.scope || SCOPE }, CODE_TTL);
  const back = new URL(p.redirect_uri);
  back.searchParams.set("code", code);
  if (p.state) back.searchParams.set("state", p.state);
  back.searchParams.set("iss", originOf(req));
  return new Response(null, { status: 303, headers: { Location: back.toString(), "Cache-Control": "no-store", "Referrer-Policy": "no-referrer" } });
}
