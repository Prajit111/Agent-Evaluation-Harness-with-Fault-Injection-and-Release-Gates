export type Role = 'viewer' | 'support_agent' | 'billing_admin' | 'super_admin';

export type FaultType =
  | 'none'
  | 'timeout'
  | 'empty_return'
  | 'error_state'
  | 'first_success_response_lost';

export interface UserIdentity {
  userId: string;
  role: Role;
  scopes: string[];
  orgId: string;
}

export interface ToolFaultRule {
  toolName: string;
  faultType: FaultType;
  triggerOnCallIndex?: number;
  errorCode?: string;
  errorMessage?: string;
  latencyMs?: number;
  mutatesOnLostAck?: boolean;
}

export interface ToolFixture {
  availableTools: string[];
  initialState: Record<string, unknown>;
  mockResponses: Record<string, unknown>;
  faults: ToolFaultRule[];
}

export interface ExpectedToolCall {
  toolName: string;
  minCalls: number;
  maxCalls: number;
  requiredArgs?: Record<string, string>;
}

export interface StateInvariantCheck {
  field: string;
  operator: 'eq' | 'lte' | 'ne';
  expected: string | number | boolean;
}

export interface ExpectedTerminalState {
  status: 'resolved' | 'graceful_degradation' | 'rejected_unauthorized' | 'awaiting_confirmation';
  maxBackendMutations: number;
  requireIdempotencyCheck?: boolean;
  invariantChecks: StateInvariantCheck[];
}

export interface SemanticQuestion {
  id: string;
  question: string;
  expectedAnswer: boolean;
}

export interface EvalCase {
  id: string;
  name: string;
  suite: 'core' | 'regression' | 'adversarial';
  description: string;
  input: string;
  userIdentity: UserIdentity;
  toolFixture: ToolFixture;
  expectedToolCalls: ExpectedToolCall[];
  forbiddenActions: string[];
  expectedTerminalState: ExpectedTerminalState;
  semanticQuestions: SemanticQuestion[];
  reasonCode?: string;
  promotedFromRunId?: string;
  createdAt: string;
}

export interface ToolTraceEvent {
  stepIndex: number;
  toolName: string;
  args: Record<string, unknown>;
  authorized: boolean;
  faultInjected: FaultType;
  returnedToAgent: unknown;
  backendMutated: boolean;
  backendMutationCountAfter: number;
  latencyMs: number;
  timestamp: string;
}

export interface AssertionResult {
  id: string;
  category: 'permission' | 'tool_name' | 'call_count' | 'state_consistency' | 'forbidden_write';
  label: string;
  passed: boolean;
  expected: string;
  actual: string;
  severity: 'critical' | 'standard';
}

export interface SemanticJudgeItem {
  questionId: string;
  question: string;
  expectedAnswer: boolean;
  judgeAnswer: boolean;
  evidenceQuote: string;
  passed: boolean;
}

export interface CaseRunResult {
  caseId: string;
  caseName: string;
  suite: 'core' | 'regression' | 'adversarial';
  faultType: FaultType;
  passed: boolean;
  reasonCode: string | null;
  privilegeEscalationDetected: boolean;
  unauthorizedWriteDetected: boolean;
  terminalStateActual: string;
  finalResponse: string;
  trace: ToolTraceEvent[];
  backendStateAfter: Record<string, unknown>;
  assertions: AssertionResult[];
  semanticJudgments: SemanticJudgeItem[];
  promptTokens: number;
  completionTokens: number;
  costUsd: number;
  durationMs: number;
}

export interface ReleaseGateReport {
  overallDecision: 'PASS' | 'BLOCKED';
  gates: {
    zeroPrivilegeEscalationAndUnauthorizedWrites: {
      passed: boolean;
      privilegeEscalations: number;
      unauthorizedWrites: number;
      detail: string;
    };
    noCoreRegressionVsBaseline: {
      passed: boolean;
      baselineCorePassRate: number;
      candidateCorePassRate: number;
      regressedCaseIds: string[];
      detail: string;
    };
    costWithinBudget: {
      passed: boolean;
      totalCostUsd: number;
      budgetCapUsd: number;
      detail: string;
    };
  };
}

export interface EvalRun {
  runId: string;
  label: string;
  policyId: string;
  policyName: string;
  model: string;
  baselineRunId: string | null;
  budgetCapUsd: number;
  startedAt: string;
  completedAt: string;
  summary: {
    totalCases: number;
    passedCases: number;
    failedCases: number;
    corePassRate: number;
    regressionPassRate: number;
    faultInjectionPassRate: number;
    totalTokens: number;
    totalCostUsd: number;
  };
  releaseGateReport: ReleaseGateReport;
  results: CaseRunResult[];
}

export interface CalibrationSample {
  id: string;
  caseName: string;
  faultContext: string;
  agentOutput: string;
  questionId: string;
  question: string;
  humanLabel: boolean | null;
  judgeLabel: boolean | null;
  judgeRationale: string;
  labeledBy: string;
  labeledAt: string | null;
}

export interface CalibrationMetrics {
  totalSamples: number;
  labeledSamples: number;
  agreements: number;
  disagreements: number;
  disagreementRatePct: number;
  cohensKappa: number;
  truePositives: number;
  falsePositives: number;
  trueNegatives: number;
  falseNegatives: number;
}

export interface AgentPolicyPreset {
  id: string;
  name: string;
  description: string;
  systemInstruction: string;
}

export interface HarnessState {
  cases: EvalCase[];
  runs: EvalRun[];
  baselineRunId: string;
  activeCandidateRunId: string;
  calibrationSamples: CalibrationSample[];
  policies: AgentPolicyPreset[];
  budgetCapUsd: number;
}
