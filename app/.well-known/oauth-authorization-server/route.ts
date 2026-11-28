import { json, originOf, preflight, SCOPE } from "@/lib/oauth";

export const dynamic = "force-dynamic";

// RFC 8414: the hub is its own authorization server.
export function GET(req: Request) {
  const o = originOf(req);
  return json(
    {
      issuer: o,
      authorization_endpoint: `${o}/oauth/authorize`,
      token_endpoint: `${o}/oauth/token`,
      registration_endpoint: `${o}/oauth/register`,
      response_types_supported: ["code"],
      grant_types_supported: ["authorization_code", "refresh_token", "client_credentials"],
      code_challenge_methods_supported: ["S256"],
      token_endpoint_auth_methods_supported: ["none", "client_secret_post", "client_secret_basic"],
      scopes_supported: [SCOPE],
      authorization_response_iss_parameter_supported: true,
    },
    200,
    { "Cache-Control": "public, max-age=300" },
  );
}
export const OPTIONS = preflight;
