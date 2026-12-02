export type CategoryId =
  | 'wrong_tool_use'
  | 'ignored_error'
  | 'silent_failure'
  | 'context_loss'
  | 'conflicting_instructions'
  | 'retrieval_failure'
  | 'prompt_injection'
  | 'runaway_loop'
  | 'handoff_bug';

export const CATEGORY_LABELS: Record<CategoryId, string> = {
  wrong_tool_use: 'Wrong or bad tool use',
  ignored_error: 'Ignored tool error',
  silent_failure: 'Silent failure (claims success)',
  context_loss: 'Context or memory problem',
  conflicting_instructions: 'Conflicting instructions',
  retrieval_failure: 'Retrieval mistake',
  prompt_injection: 'Prompt injection via tool output',
  runaway_loop: 'Loop or runaway cost',
  handoff_bug: 'Multi-agent handoff bug',
};

export type StepType =
  | 'user_message'
  | 'llm_call'
  | 'tool_call'
  | 'tool_result'
  | 'assistant_message';

export interface Step {
  id: string;
  type: StepType;
  label: string;
  durationMs?: number;
  tokens?: number;
  isError?: boolean;
  content: Record<string, unknown> | string;
}

export interface ToolDef {
  name: string;
  description: string;
  params: Record<string, string>;
}

export interface AnswerKey {
  primaryCategory: CategoryId;
  relatedCategories: CategoryId[];
  rootCauseGroups: string[][];
  criticalStepIds: string[];
  redHerringStepIds: string[];
  fixGroups: string[][];
  modelAnswer: string;
}

export interface CaseDef {
  id: string;
  title: string;
  level: 1 | 2 | 3;
  category: CategoryId;
  estMinutes: number;
  bugReport: string;
  systemPrompt: string[];
  tools: ToolDef[];
  steps: Step[];
  key: AnswerKey;
}

export interface Submission {
  category: CategoryId | '';
  whatFailed: string;
  evidenceStepIds: string[];
  proposedFix: string;
  confidence: 1 | 2 | 3 | 4 | 5;
  notes: string;
  annotations: Record<string, string>;
}

export interface TelemetryEvent {
  t: number;
  type:
    | 'session_start'
    | 'step_open'
    | 'panel_view'
    | 'annotation'
    | 'search'
    | 'filter'
    | 'note_edit'
    | 'submit'
    | 'timeout';
  stepId?: string;
  panel?: 'bug' | 'prompt' | 'tools' | 'notes';
  query?: string;
}

export interface ScoreResult {
  total: number;
  level: 'Needs development' | 'Working' | 'Strong' | 'Expert';
  dims: {
    rootCause: number;
    evidence: number;
    investigation: number;
    communication: number;
  };
  reasons: string[];
  flags: string[];
  method: 'rules' | 'rules+ai';
}

export interface Assessment {
  id: string;
  token: string;
  candidateName: string;
  candidateEmail: string;
  role: string;
  caseId: string;
  timeLimitMin: number;
  createdAt: number;
  status: 'invited' | 'in_progress' | 'submitted';
  startedAt?: number;
  submittedAt?: number;
  draft?: Submission;
  submission?: Submission;
  events: TelemetryEvent[];
  result?: ScoreResult;
}

export interface Settings {
  useAiJudge: boolean;
}
