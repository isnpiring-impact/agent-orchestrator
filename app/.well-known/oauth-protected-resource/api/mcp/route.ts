import { json, originOf, preflight, SCOPE } from "@/lib/oauth";

export const dynamic = "force-dynamic";

// RFC 9728: tells an MCP client which authorization server protects /api/mcp. That server is this hub.
export function GET(req: Request) {
  const o = originOf(req);
  return json(
    { resource: `${o}/api/mcp`, authorization_servers: [o], bearer_methods_supported: ["header"], scopes_supported: [SCOPE], resource_name: "Agent Orchestra" },
    200,
    { "Cache-Control": "public, max-age=300" },
  );
}
export const OPTIONS = preflight;
