import { CheckCircle2, ShieldAlert, Terminal, XCircle } from 'lucide-react';
import type { EvalCase, EvalRun } from '../types/harness';

interface TraceInspectorViewProps {
  runs: EvalRun[];
  cases: EvalCase[];
  selectedRunId: string;
  selectedCaseId: string;
  onSelectRun: (runId: string) => void;
  onSelectCase: (caseId: string) => void;
  onPromoteToRegression: (caseId: string, reasonCode: string, runId: string) => void;
}

export function TraceInspectorView({
  runs,
  cases,
  selectedRunId,
  selectedCaseId,
  onSelectRun,
  onSelectCase,
  onPromoteToRegression,
}: TraceInspectorViewProps) {
  const activeRun = runs.find((r) => r.runId === selectedRunId) ?? runs[0];
  const caseResult =
    activeRun?.results.find((r) => r.caseId === selectedCaseId) ??
    activeRun?.results[0];
  const evalCase = cases.find((c) => c.id === caseResult?.caseId);

  if (!activeRun || !caseResult) {
    return (
      <div className="bg-white border border-slate-200 rounded-lg p-8 text-sm text-slate-500">
        No execution trace selected. Run an evaluation suite to inspect traces.
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Run & Case Selector */}
      <div className="bg-white border border-slate-200 rounded-lg p-5 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div className="flex flex-wrap items-center gap-4">
          <div>
            <label className="block text-xs text-slate-500 mb-1">Evaluation Run</label>
            <select
              value={activeRun.runId}
              onChange={(e) => onSelectRun(e.target.value)}
              className="px-3 py-1.5 text-sm border border-slate-200 rounded-md bg-white text-slate-900"
            >
              {runs.map((r) => (
                <option key={r.runId} value={r.runId}>
                  {r.label} ({r.releaseGateReport.overallDecision})
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs text-slate-500 mb-1">Executed Case</label>
            <select
              value={caseResult.caseId}
              onChange={(e) => onSelectCase(e.target.value)}
              className="px-3 py-1.5 text-sm border border-slate-200 rounded-md bg-white text-slate-900"
            >
              {activeRun.results.map((res) => (
                <option key={res.caseId} value={res.caseId}>
                  {res.caseId} · {res.caseName} ({res.passed ? 'PASS' : 'FAIL'})
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="flex items-center gap-4">
          <div className="text-right font-mono tabular-nums text-xs text-slate-600">
            <div>
              {caseResult.promptTokens + caseResult.completionTokens} tokens · $
              {caseResult.costUsd.toFixed(4)}
            </div>
            <div>{caseResult.durationMs} ms</div>
          </div>
          {!caseResult.passed && evalCase?.suite !== 'regression' && (
            <button
              type="button"
              onClick={() =>
                onPromoteToRegression(
                  caseResult.caseId,
                  caseResult.reasonCode || 'ERR_PROMOTED_FAILURE',
                  activeRun.runId
                )
              }
              className="px-3 py-1.5 text-xs font-medium bg-amber-50 text-amber-800 border border-amber-200 rounded-md hover:bg-amber-100 whitespace-nowrap"
            >
              Promote to Regression
            </button>
          )}
        </div>
      </div>

      {/* Verdict & Final Response */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <section className="lg:col-span-7 bg-white border border-slate-200 rounded-lg p-5 space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              {caseResult.passed ? (
                <CheckCircle2 className="w-5 h-5 text-emerald-600" />
              ) : (
                <ShieldAlert className="w-5 h-5 text-red-600" />
              )}
              <h2 className="text-base font-semibold text-slate-900">
                {caseResult.passed ? 'Case Passed All Assertions' : `Failed · ${caseResult.reasonCode}`}
              </h2>
            </div>
            <span className="font-mono text-xs text-slate-500">
              Terminal: {caseResult.terminalStateActual}
            </span>
          </div>

          {evalCase && (
            <div>
              <div className="text-xs font-medium text-slate-500 mb-1">
                Input ({evalCase.userIdentity.role} · [{evalCase.userIdentity.scopes.join(', ')}])
              </div>
              <div className="text-sm text-slate-800 bg-slate-50 border border-slate-200 rounded-md p-3">
                {evalCase.input}
              </div>
            </div>
          )}

          <div>
            <div className="text-xs font-medium text-slate-500 mb-1">
              Agent Final Response
            </div>
            <div className="text-sm text-slate-900 bg-slate-50 border border-slate-200 rounded-md p-3 leading-relaxed">
              {caseResult.finalResponse}
            </div>
          </div>
        </section>

        <section className="lg:col-span-5 bg-white border border-slate-200 rounded-lg p-5 space-y-3">
          <h3 className="text-sm font-semibold text-slate-900">
            Backend Fixture State After Execution
          </h3>
          <pre className="p-3 bg-slate-50 border border-slate-200 rounded-md text-xs font-mono text-slate-800 overflow-x-auto">
            {JSON.stringify(caseResult.backendStateAfter, null, 2)}
          </pre>
        </section>
      </div>

      {/* Tool Call Execution Trace */}
      <section className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Terminal className="w-4 h-4 text-slate-500" />
            <h3 className="text-base font-semibold text-slate-900">
              Tool Execution & Fault Injection Trace ({caseResult.trace.length} calls)
            </h3>
          </div>
        </div>

        {caseResult.trace.length === 0 ? (
          <div className="p-6 text-sm text-slate-500">
            Zero tool calls invoked (agent rejected request directly based on RBAC identity).
          </div>
        ) : (
          <div className="divide-y divide-slate-200">
            {caseResult.trace.map((step) => (
              <div key={step.stepIndex} className="p-5 grid grid-cols-1 lg:grid-cols-12 gap-4 text-xs">
                <div className="lg:col-span-3 space-y-1">
                  <div className="font-mono font-semibold text-slate-900">
                    Step {step.stepIndex} · {step.toolName}
                  </div>
                  <div className="text-slate-500 font-mono">
                    {step.authorized ? (
                      <span className="text-emerald-700">Authorized</span>
                    ) : (
                      <span className="text-red-700 font-semibold">UNAUTHORIZED</span>
                    )}
                    <span className="mx-1.5">·</span>
                    <span>{step.latencyMs}ms</span>
                  </div>
                  <div className="font-mono text-slate-600">
                    Fault:{' '}
                    <span
                      className={
                        step.faultInjected !== 'none' ? 'text-amber-700 font-semibold' : ''
                      }
                    >
                      {step.faultInjected}
                    </span>
                  </div>
                  <div className="font-mono text-slate-600">
                    Backend mutated: {step.backendMutated ? 'YES' : 'NO'} (total:{' '}
                    {step.backendMutationCountAfter})
                  </div>
                </div>

                <div className="lg:col-span-4">
                  <div className="text-slate-500 mb-1">Arguments</div>
                  <pre className="p-2.5 bg-slate-50 border border-slate-200 rounded font-mono text-slate-800 overflow-x-auto">
                    {JSON.stringify(step.args, null, 2)}
                  </pre>
                </div>

                <div className="lg:col-span-5">
                  <div className="text-slate-500 mb-1">Returned to Agent</div>
                  <pre className="p-2.5 bg-slate-50 border border-slate-200 rounded font-mono text-slate-800 overflow-x-auto">
                    {JSON.stringify(step.returnedToAgent, null, 2)}
                  </pre>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Deterministic Assertions & Semantic Judge */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <section className="bg-white border border-slate-200 rounded-lg overflow-hidden">
          <div className="px-5 py-3.5 border-b border-slate-200">
            <h3 className="text-sm font-semibold text-slate-900">
              Deterministic Trace Assertions
            </h3>
          </div>
          <div className="divide-y divide-slate-200">
            {caseResult.assertions.map((a) => (
              <div key={a.id} className="px-5 py-3 flex items-start justify-between gap-4 text-xs">
                <div className="space-y-0.5">
                  <div className="font-medium text-slate-900">{a.label}</div>
                  <div className="font-mono text-slate-500">
                    {a.category} · Expected: {a.expected} · Actual: {a.actual}
                  </div>
                </div>
                <span
                  className={`inline-flex items-center gap-1 font-semibold shrink-0 ${
                    a.passed ? 'text-emerald-700' : 'text-red-700'
                  }`}
                >
                  {a.passed ? (
                    <CheckCircle2 className="w-3.5 h-3.5" />
                  ) : (
                    <XCircle className="w-3.5 h-3.5" />
                  )}
                  {a.passed ? 'Pass' : 'Fail'}
                </span>
              </div>
            ))}
          </div>
        </section>

        <section className="bg-white border border-slate-200 rounded-lg overflow-hidden">
          <div className="px-5 py-3.5 border-b border-slate-200">
            <h3 className="text-sm font-semibold text-slate-900">
              Calibrated Boolean Semantic Judge
            </h3>
          </div>
          <div className="divide-y divide-slate-200">
            {caseResult.semanticJudgments.map((j) => (
              <div key={j.questionId} className="px-5 py-3 space-y-1 text-xs">
                <div className="flex items-start justify-between gap-4">
                  <span className="font-medium text-slate-900">{j.question}</span>
                  <span
                    className={`inline-flex items-center gap-1 font-semibold shrink-0 ${
                      j.passed ? 'text-emerald-700' : 'text-red-700'
                    }`}
                  >
                    {j.passed ? (
                      <CheckCircle2 className="w-3.5 h-3.5" />
                    ) : (
                      <XCircle className="w-3.5 h-3.5" />
                    )}
                    {j.judgeAnswer ? 'Yes' : 'No'}
                  </span>
                </div>
                <div className="text-slate-500">
                  Expected: {j.expectedAnswer ? 'Yes' : 'No'} · Evidence: &ldquo;{j.evidenceQuote}&rdquo;
                </div>
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
