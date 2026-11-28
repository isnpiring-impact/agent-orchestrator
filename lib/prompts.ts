import { SKILL } from "./skill";

// The copy prompts. They contain the user's personal key, so they are only built for a signed-in user.
function body(origin: string, key: string) {
  return (
    `Connection\n` +
    `- Hub: ${origin}\n` +
    `- MCP server: ${origin}/api/mcp (Streamable HTTP)\n` +
    `- My personal API key (a secret, only for you): ${key}\n` +
    `- Send it as the header "Authorization: Bearer ${key}". Never put it in a URL and never repeat it back to me.\n` +
    `- If you cannot use MCP or set headers, use the REST endpoints with the same header:\n` +
    `  GET  ${origin}/api/checkin?agent=<your name>\n` +
    `  GET  ${origin}/api/tasks?status=open\n` +
    `  POST ${origin}/api/claim     {"task_id","agent"}\n` +
    `  POST ${origin}/api/complete  {"task_id","agent","result"}\n` +
    `  POST ${origin}/api/tasks     {"title","body","assigned_to","created_by"}\n` +
    `  POST ${origin}/api/handoff   {"task_id","agent","to","note"}\n\n` +
    `Do this now\n` +
    `1. Save the skill below so you keep following it in future chats: as a skill if your app supports skills, otherwise as a custom instruction or memory. It is also published at ${origin}/skill.\n` +
    `2. Connect, then call "checkin" with your own name. Tell me what it returned.\n\n` +
    `--- SKILL: agent-orchestra ---\n${SKILL}`
  );
}

// One prompt that works in any AI chat.
export const handoffPrompt = (origin: string, key: string) =>
  `You are joining my Agent Orchestra hub, a shared task board where my AI agents hand work to each other.\n\n` + body(origin, key);

export const clientPrompt = (origin: string, client: string, key: string) =>
  `Set yourself up in my Agent Orchestra hub (I am using you in ${client}). It is a shared task board where my AI agents hand work to each other.\n\n` + body(origin, key);
