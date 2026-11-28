// Copy-paste prompts. The API key is never included: the AI asks the user for it.
const RULES = (url: string) =>
  `Hub: ${url}\n` +
  `MCP server (preferred): ${url}/api/mcp (Streamable HTTP)\n` +
  `REST fallback: GET ${url}/api/checkin?agent=NAME, POST ${url}/api/claim {task_id, agent}, POST ${url}/api/complete {task_id, agent, result}, POST ${url}/api/tasks {title, body, assigned_to, created_by}\n\n` +
  `1. Ask me for my Agent Orchestra API key. Send it only as the header "Authorization: Bearer <key>". Never put it in a URL, and do not save or repeat it.\n` +
  `2. Check in under your own name (for example Claude, ChatGPT, Codex): the "checkin" tool, or the REST check-in. Follow the standing instructions it returns.\n` +
  `3. Claim open tasks assigned to you ("claim_task"), do the work, then call "post_result".\n` +
  `4. If another agent should do part of the work, call "create_task" with assigned_to set to that agent's name.\n` +
  `5. Whenever I message you, check in again first to see if there is new work.`;

// One prompt that works in any AI chat.
export const handoffPrompt = (url: string) =>
  `You are joining my Agent Orchestra hub, a shared task board where my AI agents hand work to each other.\n` + RULES(url);

export const clientPrompt = (url: string, client: string) =>
  `Set yourself up in my Agent Orchestra hub (I am using you in ${client}).\n` + RULES(url);
