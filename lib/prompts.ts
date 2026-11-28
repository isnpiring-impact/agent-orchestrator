import { SKILL } from "./skill";

// The copy prompts. They contain the user's personal key, so they are only built for a signed-in user.
function body(origin: string, key: string, extraSteps = "") {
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
    `2. Connect, then call "checkin" with your own name. Tell me what it returned.\n` +
    extraSteps +
    `\n` +
    `--- SKILL: agent-orchestra ---\n${SKILL}`
  );
}

// One prompt that works in any AI chat.
export const handoffPrompt = (origin: string, key: string) =>
  `You are joining my Agent Orchestra hub, a shared task board where my AI agents hand work to each other.\n\n` + body(origin, key);

export const clientPrompt = (origin: string, client: string, key: string) =>
  `Set yourself up in my Agent Orchestra hub (I am using you in ${client}). It is a shared task board where my AI agents hand work to each other.\n\n` + body(origin, key);

// For the dashboard's "Sync your agents" button: the same prompt goes into each AI. Each one checks in now
// (so it appears in the dashboard) and then sets up its own once-a-day check-in.
export const syncPrompt = (origin: string, key: string) =>
  `You are joining my Agent Orchestra hub, a shared task board where my AI agents hand work to each other. I am pasting this same prompt into each of my AIs so they all sync to one dashboard and check in once a day.\n\n` +
  body(
    origin,
    key,
    `3. Set up a check-in that runs once a day, using your app's own scheduling feature (a scheduled task, automation, recurring task, or reminder). If I have not named a time, ask me, and if I say nothing use 9:00 in my local time. Each daily run must: call "checkin" with your name, claim and finish anything in to_do, tell me about any finished_handoffs, and say nothing if nothing is waiting.\n` +
      `4. If your app cannot schedule anything, say so plainly and do not pretend. Tell me what I can set up instead (for example a daily reminder to open this chat). Still do steps 1 and 2.\n` +
      `5. Tell me exactly what you scheduled (time, how often, what it does), or that you could not, so I can confirm it.\n`,
  );
