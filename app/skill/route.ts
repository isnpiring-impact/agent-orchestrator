import { SKILL } from "@/lib/skill";

// Public, key-free copy of the skill, so any AI can fetch or re-read it.
export function GET() {
  return new Response(SKILL, { headers: { "Content-Type": "text/markdown; charset=utf-8", "Cache-Control": "public, max-age=300" } });
}
