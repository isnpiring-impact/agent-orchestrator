// The AI tools shown on the landing page and the Connect tab.
export type Client = { name: string; mark: string; how: string; kind: "prompt" | "url" | "rest" };

export const CLIENTS: Client[] = [
  { name: "Claude", mark: "C", kind: "prompt", how: "Add the MCP URL as a custom connector, then paste the prompt." },
  { name: "ChatGPT", mark: "G", kind: "prompt", how: "Add it as an MCP connector (developer mode), then paste the prompt." },
  { name: "Codex", mark: "X", kind: "prompt", how: "Add the MCP server in its config, then paste the prompt." },
  { name: "Cursor", mark: "Cu", kind: "prompt", how: "Add the MCP server in settings, then paste the prompt." },
  { name: "Gemini", mark: "Ge", kind: "prompt", how: "Add the MCP server in its settings, then paste the prompt." },
  { name: "Windsurf", mark: "W", kind: "prompt", how: "Add the MCP server in settings, then paste the prompt." },
  { name: "Any MCP client", mark: "M", kind: "url", how: "Streamable HTTP. Bearer key in the Authorization header." },
  { name: "Any agent with web access", mark: "R", kind: "rest", how: "No MCP? It can call the REST endpoints instead." },
];
