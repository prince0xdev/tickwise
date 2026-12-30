/** Types of the contract packages/contract/openapi.yaml. Durations are in seconds. */

export type Category =
  | 'coding' | 'ai_coding' | 'debugging' | 'building' | 'running_tests' | 'writing_tests'
  | 'code_reviewing' | 'writing_docs' | 'browsing' | 'meeting' | 'other';

export interface Heartbeat {
  /** A UUID created by the client: the server uses it to ignore duplicates. */
  id: string;
  entity: string;
  type: 'file' | 'app' | 'domain';
  /** Unix seconds, with decimals. */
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
  /** The sum of the sessions: three agents for one hour make three hours. */
  agent_seconds: number;
  /** Calendar time when at least one agent was working. */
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
  /** Time at work. Shorter than from start to end when the agent waited for the person. */
  agent_seconds: number;
}
export interface AiSessionUpsert { external_id: string; tool: AiTool; started_at: string; ended_at?: string | null; model?: string | null; project?: string | null; branch?: string | null }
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

/* Account, keys and machines */
export interface User { id: string; username: string; email: string; name: string | null; avatar_url: string | null; email_verified: boolean; created_at: string }
export interface Machine { id: string; name: string; os: string; editor: string | null; last_seen_at: string }
export interface Meta { version: string; min_extension_version: string; public_instance: boolean; registration_open: boolean; github_sign_in: boolean }
export type DurationSource = 'human' | 'agent' | 'external';
export interface TimeSpan { start: string; end: string; seconds: number; project: string | null; category: Category; source: DurationSource }

/* Import, export and long jobs */
export interface Job {
  id: string; kind: 'import' | 'export' | 'rules_apply' | 'recompute'; status: 'queued' | 'running' | 'succeeded' | 'failed' | 'cancelled';
  progress: number; error?: string | null; created_at: string; finished_at: string | null;
}
export interface ExportInput { format: 'json' | 'csv'; scope: 'heartbeats' | 'daily'; from?: string; to?: string }
export interface Export {
  id: string; format: 'json' | 'csv'; scope: 'heartbeats' | 'daily'; status: 'queued' | 'running' | 'ready' | 'failed' | 'expired';
  download_url: string | null; expires_at: string | null; created_at: string;
}
export interface ModelPrice {
  id: string; model: string; input_per_million_usd: number; output_per_million_usd: number; cache_read_per_million_usd: number | null;
  cache_write_per_million_usd: number | null; effective_from: string; effective_to: string | null;
}

/* Assistant */
export interface AssistantProvider { provider: 'anthropic' | 'openai' | 'compatible'; model: string; base_url: string | null; key_hint: string | null }
export interface DailySummary { date: string; markdown: string; evidence: Evidence[] }
export interface Conversation { id: string; title: string; created_at: string; updated_at: string }
export interface ConversationDetail { conversation: Conversation; messages: Message[] }

/* Rules and external durations */
export type RuleField = 'entity' | 'project' | 'branch' | 'language' | 'category' | 'editor';
export type RuleTarget = 'project' | 'language' | 'category' | 'branch';
export interface RuleInput {
  field: RuleField; operator: 'equals' | 'contains' | 'starts_with' | 'regex'; value: string; action: 'set' | 'exclude';
  target_field?: RuleTarget | null; target_value?: string | null; position?: number; enabled?: boolean;
}
export interface Rule extends Required<RuleInput> { id: string }
export interface RulePreview { matched_heartbeats: number; seconds_affected: number; samples: { entity: string; before: string | null; after: string | null }[] }
export interface ExternalDurationInput { external_id: string; source: string; category: Category; start: string; end: string; title?: string | null; project?: string | null }
export interface ExternalDuration extends Required<ExternalDurationInput> { id: string }

/* Integrations */
export type IntegrationProvider = 'github' | 'gitlab' | 'slack' | 'google_calendar' | 'microsoft_calendar';
export interface Integration {
  id: string; provider: IntegrationProvider; account: string; status: 'connected' | 'expired' | 'error'; scopes: string[]; settings: Record<string, unknown>; connected_at: string;
}
export interface Commit { sha: string; message: string; author: string; committed_at: string; branch: string | null; human_seconds: number; agent_seconds: number }
export interface PullRequest { number: number; title: string; state: 'open' | 'closed' | 'merged'; url: string; human_seconds: number; agent_seconds: number; commits: number }

/* Reports and public sharing */
export interface ReportSettings { daily: boolean; weekly: boolean; monthly: boolean; hour: number }
export type ReportFrequency = 'daily' | 'weekly' | 'monthly';
export interface ReportPreview { subject: string; html: string; text: string }
export interface ProfileSettings { enabled: boolean; bio: string | null; show_total_time: boolean; show_languages: boolean; show_projects: boolean; show_ai: boolean }
export interface PublicProfile {
  username: string; name: string | null; avatar_url: string | null; bio: string | null; total_seconds: number | null;
  languages: BreakdownItem[] | null; projects: BreakdownItem[] | null; ai: Totals | null;
}
export type EmbedKind = 'badge' | 'languages' | 'activity' | 'projects';
export type EmbedRange = 'last_7_days' | 'last_30_days' | 'all_time';
export interface EmbedInput { kind: EmbedKind; range: EmbedRange; project_id?: string | null }
export interface Embed extends Required<EmbedInput> { id: string; token: string; url: string; created_at: string }
export interface Leaderboard { id: string; name: string; owner_id: string; metric: 'human_time' | 'agent_time'; members: number; created_at: string }
export interface RankEntry { rank: number; username: string; avatar_url: string | null; seconds: number; languages: string[] }

/* Teams, invoices and developer tools */
export type Role = Team['role'];
export interface Member { user_id: string; username: string; role: Role; consent_status: 'pending' | 'granted' | 'revoked'; joined_at: string }
export interface TeamInvite { id: string; email: string; role: Exclude<Role, 'owner'>; expires_at: string }
export interface InvoiceLine { description: string; project_id: string | null; hours: number; rate: string; amount: string }
export interface InvoiceInput {
  client_name: string; client_address?: string | null; currency: string; from: string; to: string; project_ids: string[]; hourly_rate: string;
  tax_rate?: number; due_at?: string | null;
}
/** Amounts are decimal strings, so no cent is ever lost. */
export interface Invoice {
  id: string; number: string | null; status: 'draft' | 'issued' | 'paid' | 'void'; client_name: string; client_address: string | null; currency: string;
  from: string; to: string; lines: InvoiceLine[]; tax_rate: number; subtotal: string; tax: string; total: string; issued_at: string | null; due_at: string | null;
}
export type WebhookEvent = 'goal.met' | 'ai_budget.threshold_reached' | 'report.ready' | 'export.ready' | 'import.completed' | 'team.member_joined' | 'ai_session.ended';
export interface Webhook { id: string; url: string; events: WebhookEvent[]; team_id: string | null; enabled: boolean; created_at: string }
export interface Delivery { id: string; event: WebhookEvent; status: 'pending' | 'delivered' | 'failed'; response_code: number | null; attempts: number; created_at: string }
export interface OauthApp { id: string; name: string; client_id: string; redirect_uris: string[]; confidential: boolean; created_at: string }
/** What an app asks for, before the person answers. */
export interface OauthRequest { id: string; app_name: string; owner: string; redirect_uri: string; scopes: string[]; expires_at: string }
export interface Grant { id: string; app_name: string; scopes: string[]; created_at: string; last_used_at: string | null }
