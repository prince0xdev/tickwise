/** Types du contrat packages/contract/openapi.yaml. Les durées sont en secondes. */

export type Category =
  | 'coding' | 'ai_coding' | 'debugging' | 'building' | 'running_tests' | 'writing_tests'
  | 'code_reviewing' | 'writing_docs' | 'browsing' | 'meeting' | 'other';

export interface Heartbeat {
  /** UUID créé par le client : le serveur s'en sert pour ignorer les doublons. */
  id: string;
  entity: string;
  type: 'file' | 'app' | 'domain';
  /** Secondes Unix, avec décimales. */
  time: number;
  category?: Category;
  project?: string | null;
  branch?: string | null;
  language?: string | null;
  editor?: string | null;
  machine?: string | null;
  is_write?: boolean;
  lines?: number | null;
  line_number?: number | null;
  cursor_position?: number | null;
  human_lines_changed?: number | null;
  ai_lines_changed?: number | null;
  unknown_lines_changed?: number | null;
}

export interface HeartbeatResult { id: string; status: 'accepted' | 'duplicate' | 'rejected'; error?: string | null }
export interface HeartbeatBatchResult { accepted: number; duplicates: number; rejected: number; results: HeartbeatResult[] }

export interface Totals {
  human_seconds: number;
  /** Somme des sessions : trois agents pendant une heure font trois heures. */
  agent_seconds: number;
  /** Temps au calendrier où au moins un agent travaillait. */
  agent_wall_seconds: number;
  ai_cost_usd: number;
}

export interface BreakdownItem { key: string; label: string; human_seconds: number; agent_seconds: number; share: number }
export interface TimelinePoint { start: string; end: string; human_seconds: number; agent_seconds: number }
export type Interval = '15m' | 'hour' | 'day' | 'week' | 'month';
export interface Timeline { interval: Interval; points: TimelinePoint[] }
export type Dimension = 'project' | 'language' | 'editor' | 'machine' | 'branch' | 'file' | 'category';
export interface Breakdown { by: string; items: BreakdownItem[] }

export interface GoalProgress {
  goal_id: string; period_start: string; period_end: string; value: number; target: number; ratio: number; met: boolean;
}
export type GoalMetric = 'human_time' | 'agent_time' | 'ai_cost';
export interface GoalInput {
  title: string; metric: GoalMetric; direction: 'at_least' | 'at_most'; target: number; period: 'day' | 'week' | 'month';
  project_ids?: string[]; languages?: string[];
}
export interface Goal extends Required<GoalInput> { id: string; active: boolean; created_at: string }

export interface TodayProject { id: string; name: string; branch: string | null; today_seconds: number; week_seconds: number }
export interface Today {
  date: string; totals: Totals; average_human_seconds: number; current_project: TodayProject | null;
  projects: BreakdownItem[]; languages: BreakdownItem[]; hours: TimelinePoint[];
  active_ai_sessions: number; goals: GoalProgress[]; updated_at: string;
}
export interface Summary {
  from: string; to: string; totals: Totals; daily_average_seconds: number; active_days: number;
  best_day: string | null; previous: Totals | null;
}

export interface Repository { id: string; provider: 'github' | 'gitlab'; full_name: string; url: string }
export interface Project {
  id: string; name: string; color: string | null; archived: boolean; hourly_rate: number | null;
  repository: Repository | null; first_seen_at: string; last_seen_at: string; totals: Totals;
}
export interface Branch { name: string; human_seconds: number; agent_seconds: number; last_seen_at: string }
export interface ProjectFile { path: string; language: string | null; human_seconds: number; agent_seconds: number }

export type AiTool = 'claude_code' | 'codex' | 'cursor' | 'copilot' | 'other';
export interface Tokens { input: number; output: number; cache_read: number; cache_write: number }
export interface AiSession {
  id: string; external_id: string; tool: AiTool; model: string | null; project: string | null; branch: string | null;
  status: 'active' | 'ended'; started_at: string; ended_at: string | null; tokens: Tokens; cost_usd: number; lines_changed: number;
}
export interface Attribution { human_lines: number; ai_lines: number; unknown_lines: number }
export interface AiSummary { totals: Totals; sessions: number; tokens: Tokens; attribution: Attribution }
export interface AiCost { key: string; label: string; tokens: Tokens; cost_usd: number; price_ids: string[] }
export interface AiCosts { by: 'model' | 'project' | 'tool' | 'day'; total_usd: number; estimated: boolean; items: AiCost[] }

export interface Settings {
  timezone: string; locale: 'fr' | 'en'; idle_timeout_minutes: number; week_start: 'monday' | 'sunday'; currency: string;
}
export interface Privacy {
  hide_file_names: boolean; hide_folder_names: boolean; hide_branch_names: boolean; hide_project_names: boolean;
  include: string[]; exclude: string[];
}

export interface Evidence { tool: string; from: string; to: string; filters: Record<string, unknown>; result: Record<string, unknown> }
export interface Message { id: string; role: 'user' | 'assistant'; content: string; evidence: Evidence[]; created_at: string }

export interface Team { id: string; name: string; slug: string; role: 'owner' | 'admin' | 'member' | 'viewer'; members: number; created_at: string }
export interface Consent {
  team_id: string; project_ids: string[]; share_human_time: boolean; share_agent_time: boolean; share_ai_cost: boolean; updated_at: string;
}
export interface TeamDashboard { id: string; name: string; project_names: string[]; member_ids: string[]; anonymous: boolean; created_at: string }
export interface TeamStats { totals: Totals; members: BreakdownItem[]; projects: BreakdownItem[]; timeline: Timeline }
export interface AiBudget { monthly_limit_usd: number; spent_usd: number; ratio: number; alert_thresholds: number[] }

export interface DeviceCode { device_code: string; user_code: string; verification_uri: string; expires_in: number; interval: number }
export interface ApiKey {
  id: string; name: string; prefix: string; scopes: string[]; last_used_at: string | null; expires_at: string | null; created_at: string;
}
export interface Page<T> { data: T[]; next_cursor: string | null }
export interface Problem { type: string; title: string; status: number; detail?: string; code: string; request_id: string }
