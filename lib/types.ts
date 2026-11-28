export type Agent = { name: string; role: string; instructions: string; color: string; last_seen_at?: string | null };
export type Status = "open" | "claimed" | "done";
export type Task = {
  id: string;
  title: string;
  body: string;
  assigned_to: string | null;
  created_by: string;
  status: Status;
  claimed_by: string | null;
  result: string | null;
  repeat_minutes: number | null;
  reported: boolean; // true once the creating agent has been shown the finished result
  created_at: string;
  updated_at: string;
};
export type Link = { id: string; from_agent: string; to_agent: string };
export type NewTask = {
  title: string;
  body?: string;
  assigned_to?: string | null;
  created_by?: string;
  repeat_minutes?: number | null;
};
