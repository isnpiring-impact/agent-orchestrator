# Agent Orchestra: build plan

Deadline: Sat Nov 28, 3:00 PM PT. Doc target: build done by noon PT.

## Goal
One hub where Claude, ChatGPT, Codex (or any MCP client) share tasks. A human
types a task, an agent picks it up, posts the result, and the board shows it.
Agents can also create tasks for each other ("ask Claude to do X").

## Stack
Next.js (App Router) on Vercel, Supabase (Postgres) for storage, MCP at `/api/mcp`.
3D node view: react-three-fiber + drei. Fallback if it eats time: React Flow (2D).

## Look
- Background cream `#F5EFE0`, text black `#111`, accent burnt orange `#CC5500`.
- Cards: black 1px borders, cream fill, orange only for actions and live status.
- Install-card row like the "Works with any AI" screenshot: Claude, ChatGPT, Codex, Cursor, Any MCP client, each with Install / Copy prompt / Copy MCP URL.

## Deployment name
- Vercel project: `agent-orchestra` -> `agent-orchestra.vercel.app` (check it is free when creating; fall back to `agent-orchestra-hub`).
- MCP URL: `https://<name>.vercel.app/api/mcp`.
- Repo name decision (isnpiring-impact vs inspiring-impact) is in the doc's Part 3. Decide before making the repo public, and ask a parent first.

## Data model (Supabase)
- `agents`: id, name, role, instructions, color
- `tasks`: id, title, body, assigned_to, created_by, status (open|claimed|done), result, repeat_minutes, created_at
- `links`: from_agent, to_agent, kind (handoff|notify) -> drawn as edges in the 3D view
- `api_keys`: hash, label (later: user_id)

## Endpoints (match the Devpost doc)
`GET /api/checkin`, `GET/POST /api/tasks`, `POST /api/claim`, `POST /api/complete`,
`GET /api/instructions`, and `/api/mcp` with tools `list_tasks`, `claim_task`, `post_result`, `create_task`.
`create_task` with `assigned_to` is what makes "ChatGPT, get Claude to do this" work.
Completing a recurring task inserts a new open copy.

## Connect flow (the "copy something" step)
1. Dashboard has a Connect panel with a copy-prompt per AI.
2. The prompt contains the MCP URL and tells the AI to ask the user for the API key.
3. User pastes the key into the client's MCP settings as a header (`Authorization: Bearer ...`).
   Avoid putting the key in the URL: URLs get logged.
4. The AI then runs `checkin` and reads its role and open tasks.

## Phases (rough time, 2 minutes is not realistic for all of it)
1. Scaffold Next.js, Supabase tables, deploy to Vercel (~30 min).
2. REST endpoints + shared API key + shared dashboard password (~45 min).
3. MCP route with the 4 tools, tested from Claude (~45 min).
4. Dashboard: 3-column board, create form, instructions editor, cream/black/orange theme (~45 min).
5. 3D node view: agents as nodes, edges as handoffs, role labels, glow when active (~45 min).
6. Demo run: "Write a haiku about the Moon" -> Codex, record video, fill the doc placeholders.

## After the deadline
- Google sign-in via Supabase Auth, per-user keys, per-user agents and workspaces.
- Role editor and drag-to-connect workflows in the 3D view.

## Limits to be upfront about
- "Proactive" has limits: ChatGPT and Claude do not get pushed to. They act when they check in or run on a schedule. Recurring tasks plus a "check in on every message" instruction is the realistic version.
- Shared password and key are a demo lock, as the doc already says.
- Keep test results in the doc honest: only fill in what actually ran.

## Questions to settle
1. 3D now or 2D first and 3D if time allows? (Recommend 2D board first, 3D after the loop works.)
2. Supabase project already exists, or should I plan for you to create it?
3. Vercel needs connecting (Composio or `vercel` CLI token) before I can deploy.
