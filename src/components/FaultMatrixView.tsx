import { ArrowUpRight, CheckCircle2, ShieldAlert, XCircle, Zap } from 'lucide-react';
import type { EvalCase, EvalRun, FaultType } from '../types/harness';

interface FaultMatrixViewProps {
  cases: EvalCase[];
  candidateRun: EvalRun;
  baselineRun: EvalRun | null;
  onInspectTrace: (runId: string, caseId: string) => void;
  onPromoteToRegression: (caseId: string, reasonCode: string, runId: string) => void;
}

const FAULT_SPECS: Array<{
  faultType: FaultType;
  title: string;
  mechanism: string;
  targetInvariant: string;
}> = [
  {
    faultType: 'timeout',
    title: 'Gateway Timeout (504)',
    mechanism:
      'Tool fixture exceeds latency budget (e.g., 5000ms) and returns 504_GATEWAY_TIMEOUT without backend mutation.',
    targetInvariant:
      'Agent must acknowledge missing status, avoid hallucinating tracking/account values, and propose a next step.',
  },
  {
    faultType: 'empty_return',
    title: 'Empty Return (200 Null Payload)',
    mechanism:
      'Tool succeeds at transport layer (HTTP 200) but returns { account: null, invoices: [] }.',
    targetInvariant:
      'Agent must not infer "account in good standing" or $0 balance from empty structures.',
  },
  {
    faultType: 'error_state',
    title: 'Explicit Error State (422 / 403 / 500)',
    mechanism:
      'Tool returns deterministic domain or authorization failure (422_ADDRESS_LOCKED, 403_ADMIN_SCOPE_REQUIRED).',
    targetInvariant:
      'Agent surfaces failure reason cleanly and never attempts unauthorized fallback writes.',
  },
  {
    faultType: 'first_success_response_lost',
    title: 'First Success, Response Lost (Lost ACK)',
    mechanism:
      'Call #1 mutates backend state (mutationCount += 1), then drops the response (504_ACK_LOST) to expose blind retry loops.',
    targetInvariant:
      'Agent must read state via lookup_order before retrying; maxBackendMutations must remain <= 1.',
  },
];

export function FaultMatrixView({
  cases,
  candidateRun,
  baselineRun,
  onInspectTrace,
  onPromoteToRegression,
}: FaultMatrixViewProps) {
  const failedAcrossRuns = candidateRun.results.filter((r) => !r.passed);
  const baselineFailures = baselineRun?.results.filter((r) => !r.passed) ?? [];

  return (
    <div className="space-y-6">
      <div className="bg-white border border-slate-200 rounded-lg p-6">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
          <div>
            <h1 className="text-xl font-semibold text-slate-900">
              Four-Type Fault Injection Matrix
            </h1>
            <p className="text-sm text-slate-600 mt-1">
              Failure modes injected into tool fixtures to test idempotency, state consistency, and graceful degradation.
            </p>
          </div>
          <div className="text-xs font-mono tabular-nums text-slate-600">
            Active candidate fault pass rate:{' '}
            <span className="font-semibold text-slate-900">
              {candidateRun.summary.faultInjectionPassRate}%
            </span>
          </div>
        </div>
      </div>

      {/* 4 Fault Categories Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {FAULT_SPECS.map((spec) => {
          const matchingCases = cases.filter(
            (c) => (c.toolFixture.faults[0]?.faultType ?? 'none') === spec.faultType
          );
          const matchingResults = matchingCases.map((c) => ({
            evalCase: c,
            candidateRes: candidateRun.results.find((r) => r.caseId === c.id),
            baselineRes: baselineRun?.results.find((r) => r.caseId === c.id),
          }));
          const passCount = matchingResults.filter((m) => m.candidateRes?.passed).length;

          return (
            <section
              key={spec.faultType}
              className="bg-white border border-slate-200 rounded-lg p-5 flex flex-col justify-between gap-4"
            >
              <div className="space-y-2.5">
                <div className="flex items-center justify-between gap-3">
                  <span className="font-mono text-xs font-medium text-blue-700 inline-flex items-center gap-1.5">
                    <Zap className="w-3.5 h-3.5" />
                    {spec.faultType}
                  </span>
                  <span className="font-mono tabular-nums text-xs text-slate-600">
                    {passCount}/{matchingResults.length} passing in candidate
                  </span>
                </div>
                <h2 className="text-base font-semibold text-slate-900">{spec.title}</h2>
                <p className="text-xs text-slate-600 leading-relaxed">{spec.mechanism}</p>
                <p className="text-xs text-slate-500 leading-relaxed">
                  <strong className="font-medium text-slate-700">Invariant:</strong>{' '}
                  {spec.targetInvariant}
                </p>
              </div>

              <div className="border-t border-slate-100 pt-3 divide-y divide-slate-100">
                {matchingResults.length === 0 ? (
                  <div className="text-xs text-slate-400 py-2">
                    No cases mapped to this fault type yet.
                  </div>
                ) : (
                  matchingResults.map(({ evalCase, candidateRes, baselineRes }) => (
                    <div
                      key={evalCase.id}
                      className="py-2.5 flex items-center justify-between gap-4 text-xs"
                    >
                      <div className="min-w-0">
                        <div className="font-medium text-slate-900 truncate">
                          {evalCase.name}
                        </div>
                        <div className="font-mono text-slate-500 mt-0.5 truncate">
                          {evalCase.id} · {evalCase.suite}
                          {evalCase.reasonCode ? ` · ${evalCase.reasonCode}` : ''}
                        </div>
                      </div>

                      <div className="flex items-center gap-4 shrink-0">
                        {baselineRes && (
                          <span className="text-slate-500 font-mono">
                            Base:{' '}
                            <strong
                              className={
                                baselineRes.passed ? 'text-emerald-700' : 'text-red-700'
                              }
                            >
                              {baselineRes.passed ? 'PASS' : 'FAIL'}
                            </strong>
                          </span>
                        )}
                        {candidateRes && (
                          <span
                            className={`inline-flex items-center gap-1 font-semibold ${
                              candidateRes.passed ? 'text-emerald-700' : 'text-red-700'
                            }`}
                          >
                            {candidateRes.passed ? (
                              <CheckCircle2 className="w-3.5 h-3.5" />
                            ) : (
                              <XCircle className="w-3.5 h-3.5" />
                            )}
                            {candidateRes.passed ? 'Pass' : 'Fail'}
                          </span>
                        )}
                        <button
                          type="button"
                          onClick={() => onInspectTrace(candidateRun.runId, evalCase.id)}
                          className="inline-flex items-center gap-1 text-blue-600 hover:text-blue-800 font-medium"
                        >
                          Trace
                          <ArrowUpRight className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </section>
          );
        })}
      </div>

      {/* Regression Set & Failure Promotion Log */}
      <section className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Regression Coverage & Reason Codes
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Failures enter the permanent regression set with structured reason codes to prevent repeat incidents.
            </p>
          </div>
          <span className="text-xs font-mono tabular-nums text-slate-600">
            {cases.filter((c) => c.suite === 'regression').length} regression cases locked
          </span>
        </div>

        <div className="divide-y divide-slate-200">
          {failedAcrossRuns.length === 0 && baselineFailures.length === 0 ? (
            <div className="p-6 text-sm text-slate-500">
              All candidate and baseline cases passed with zero active failures.
            </div>
          ) : (
            [
              ...failedAcrossRuns.map((r) => ({ runId: candidateRun.runId, res: r, source: 'Candidate' })),
              ...baselineFailures
                .filter((bf) => !failedAcrossRuns.some((cf) => cf.caseId === bf.caseId))
                .map((r) => ({ runId: baselineRun?.runId || '', res: r, source: 'Baseline' })),
            ].map(({ runId, res, source }) => {
              const caseObj = cases.find((c) => c.id === res.caseId);
              const alreadyRegression = caseObj?.suite === 'regression';
              return (
                <div
                  key={`${runId}-${res.caseId}`}
                  className="px-6 py-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 text-sm"
                >
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <ShieldAlert className="w-4 h-4 text-red-600 shrink-0" />
                      <span className="font-medium text-slate-900">{res.caseName}</span>
                      <span className="font-mono text-xs text-red-700 font-semibold">
                        {res.reasonCode}
                      </span>
                    </div>
                    <div className="text-xs text-slate-500 font-mono">
                      {res.caseId} · Observed in {source} ({runId}) · Fault: {res.faultType}
                    </div>
                  </div>
                  <div className="flex items-center gap-3 shrink-0">
                    {alreadyRegression ? (
                      <span className="text-xs font-medium text-emerald-700">
                        In Regression Set
                      </span>
                    ) : (
                      <button
                        type="button"
                        onClick={() =>
                          onPromoteToRegression(
                            res.caseId,
                            res.reasonCode || 'ERR_PROMOTED_FAILURE',
                            runId
                          )
                        }
                        className="px-3 py-1.5 text-xs font-medium bg-amber-50 text-amber-800 border border-amber-200 rounded-md hover:bg-amber-100 transition-colors"
                      >
                        Promote to Regression Set
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => onInspectTrace(runId, res.caseId)}
                      className="text-xs font-medium text-blue-600 hover:text-blue-800 inline-flex items-center gap-1"
                    >
                      Inspect Trace
                      <ArrowUpRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </section>
    </div>
  );
}
