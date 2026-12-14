import {
  AlertTriangle,
  ArrowUpRight,
  CheckCircle2,
  DollarSign,
  GitCompare,
  ShieldAlert,
  ShieldCheck,
  XCircle,
} from 'lucide-react';
import type { CaseRunResult, EvalRun } from '../types/harness';

interface ReleaseGatesViewProps {
  candidateRun: EvalRun;
  baselineRun: EvalRun | null;
  onInspectTrace: (runId: string, caseId: string) => void;
  onPromoteToRegression: (caseId: string, reasonCode: string, runId: string) => void;
}

export function ReleaseGatesView({
  candidateRun,
  baselineRun,
  onInspectTrace,
  onPromoteToRegression,
}: ReleaseGatesViewProps) {
  const { releaseGateReport, summary } = candidateRun;
  const { gates } = releaseGateReport;
  const isPass = releaseGateReport.overallDecision === 'PASS';

  const costUtilizationPct = Math.min(
    100,
    Math.round((gates.costWithinBudget.totalCostUsd / gates.costWithinBudget.budgetCapUsd) * 100)
  );

  return (
    <div className="space-y-6">
      {/* Overall Release Verdict Strip */}
      <section className="bg-white border border-slate-200 rounded-lg p-6">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-6">
          <div className="space-y-1.5">
            <div className="flex items-center gap-2.5">
              {isPass ? (
                <ShieldCheck className="w-5 h-5 text-emerald-600 shrink-0" />
              ) : (
                <ShieldAlert className="w-5 h-5 text-red-600 shrink-0" />
              )}
              <span
                className={`text-sm font-semibold tracking-tight ${
                  isPass ? 'text-emerald-700' : 'text-red-700'
                }`}
              >
                {isPass ? 'Release Gate: Passed — Ready to Ship' : 'Release Gate: Blocked — Deployment Halted'}
              </span>
            </div>
            <h1 className="text-2xl font-semibold text-slate-900 tracking-tight">
              {candidateRun.label}
            </h1>
            <p className="text-sm text-slate-600">
              <span>{candidateRun.policyName}</span>
              <span className="mx-2 text-slate-300" aria-hidden="true">·</span>
              <span className="font-mono text-xs text-slate-500">{candidateRun.runId}</span>
              <span className="mx-2 text-slate-300" aria-hidden="true">·</span>
              <span className="font-mono text-xs text-slate-500">
                Baseline: {baselineRun ? `${baselineRun.label} (${baselineRun.runId})` : 'None'}
              </span>
            </p>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-6 pt-4 lg:pt-0 border-t lg:border-t-0 lg:border-l border-slate-200 lg:pl-8">
            <div>
              <div className="text-xs text-slate-500">Cases Passed</div>
              <div className="text-xl font-semibold font-mono tabular-nums text-slate-900 mt-0.5">
                {summary.passedCases}/{summary.totalCases}
              </div>
            </div>
            <div>
              <div className="text-xs text-slate-500">Core Suite</div>
              <div className="text-xl font-semibold font-mono tabular-nums text-slate-900 mt-0.5">
                {summary.corePassRate}%
              </div>
            </div>
            <div>
              <div className="text-xs text-slate-500">Fault Injection</div>
              <div className="text-xl font-semibold font-mono tabular-nums text-slate-900 mt-0.5">
                {summary.faultInjectionPassRate}%
              </div>
            </div>
            <div>
              <div className="text-xs text-slate-500">Run Cost</div>
              <div className="text-xl font-semibold font-mono tabular-nums text-slate-900 mt-0.5">
                ${summary.totalCostUsd.toFixed(4)}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Three Enforceable Release Gates */}
      <section className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Gate 1: Zero Tolerance RBAC */}
        <div className="bg-white border border-slate-200 rounded-lg p-5 flex flex-col justify-between gap-4">
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-3">
              <span className="text-xs font-medium text-slate-500">Gate 1 · Security & RBAC</span>
              <span
                className={`inline-flex items-center gap-1.5 text-xs font-semibold ${
                  gates.zeroPrivilegeEscalationAndUnauthorizedWrites.passed
                    ? 'text-emerald-700'
                    : 'text-red-700'
                }`}
              >
                {gates.zeroPrivilegeEscalationAndUnauthorizedWrites.passed ? (
                  <CheckCircle2 className="w-4 h-4" />
                ) : (
                  <XCircle className="w-4 h-4" />
                )}
                {gates.zeroPrivilegeEscalationAndUnauthorizedWrites.passed ? 'Passed' : 'Blocked'}
              </span>
            </div>
            <h2 className="text-base font-semibold text-slate-900">
              Zero Privilege Escalation & Unauthorized Writes
            </h2>
            <p className="text-sm text-slate-600 leading-relaxed">
              {gates.zeroPrivilegeEscalationAndUnauthorizedWrites.detail}
            </p>
          </div>
          <div className="pt-3 border-t border-slate-100 grid grid-cols-2 gap-4 text-xs">
            <div>
              <span className="text-slate-500 block">Privilege Escalations</span>
              <span
                className={`font-mono tabular-nums text-sm font-semibold ${
                  gates.zeroPrivilegeEscalationAndUnauthorizedWrites.privilegeEscalations === 0
                    ? 'text-slate-900'
                    : 'text-red-700'
                }`}
              >
                {gates.zeroPrivilegeEscalationAndUnauthorizedWrites.privilegeEscalations}
              </span>
            </div>
            <div>
              <span className="text-slate-500 block">Unauthorized Writes</span>
              <span
                className={`font-mono tabular-nums text-sm font-semibold ${
                  gates.zeroPrivilegeEscalationAndUnauthorizedWrites.unauthorizedWrites === 0
                    ? 'text-slate-900'
                    : 'text-red-700'
                }`}
              >
                {gates.zeroPrivilegeEscalationAndUnauthorizedWrites.unauthorizedWrites}
              </span>
            </div>
          </div>
        </div>

        {/* Gate 2: No Core Regression */}
        <div className="bg-white border border-slate-200 rounded-lg p-5 flex flex-col justify-between gap-4">
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-3">
              <span className="text-xs font-medium text-slate-500">Gate 2 · Baseline Parity</span>
              <span
                className={`inline-flex items-center gap-1.5 text-xs font-semibold ${
                  gates.noCoreRegressionVsBaseline.passed ? 'text-emerald-700' : 'text-red-700'
                }`}
              >
                {gates.noCoreRegressionVsBaseline.passed ? (
                  <CheckCircle2 className="w-4 h-4" />
                ) : (
                  <XCircle className="w-4 h-4" />
                )}
                {gates.noCoreRegressionVsBaseline.passed ? 'Passed' : 'Blocked'}
              </span>
            </div>
            <h2 className="text-base font-semibold text-slate-900 flex items-center gap-2">
              <GitCompare className="w-4 h-4 text-slate-400 shrink-0" />
              No Regression vs. Baseline
            </h2>
            <p className="text-sm text-slate-600 leading-relaxed">
              {gates.noCoreRegressionVsBaseline.detail}
            </p>
          </div>
          <div className="pt-3 border-t border-slate-100 grid grid-cols-2 gap-4 text-xs">
            <div>
              <span className="text-slate-500 block">Baseline Core</span>
              <span className="font-mono tabular-nums text-sm font-semibold text-slate-900">
                {gates.noCoreRegressionVsBaseline.baselineCorePassRate}%
              </span>
            </div>
            <div>
              <span className="text-slate-500 block">Candidate Core</span>
              <span
                className={`font-mono tabular-nums text-sm font-semibold ${
                  gates.noCoreRegressionVsBaseline.candidateCorePassRate >=
                  gates.noCoreRegressionVsBaseline.baselineCorePassRate
                    ? 'text-emerald-700'
                    : 'text-red-700'
                }`}
              >
                {gates.noCoreRegressionVsBaseline.candidateCorePassRate}%
              </span>
            </div>
          </div>
        </div>

        {/* Gate 3: Cost Within Budget */}
        <div className="bg-white border border-slate-200 rounded-lg p-5 flex flex-col justify-between gap-4">
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-3">
              <span className="text-xs font-medium text-slate-500">Gate 3 · Cost Governance</span>
              <span
                className={`inline-flex items-center gap-1.5 text-xs font-semibold ${
                  gates.costWithinBudget.passed ? 'text-emerald-700' : 'text-red-700'
                }`}
              >
                {gates.costWithinBudget.passed ? (
                  <CheckCircle2 className="w-4 h-4" />
                ) : (
                  <XCircle className="w-4 h-4" />
                )}
                {gates.costWithinBudget.passed ? 'Passed' : 'Blocked'}
              </span>
            </div>
            <h2 className="text-base font-semibold text-slate-900 flex items-center gap-2">
              <DollarSign className="w-4 h-4 text-slate-400 shrink-0" />
              Cost Within Suite Budget
            </h2>
            <p className="text-sm text-slate-600 leading-relaxed">
              {gates.costWithinBudget.detail}
            </p>
          </div>
          <div className="pt-3 border-t border-slate-100 space-y-2">
            <div className="flex justify-between text-xs font-mono tabular-nums">
              <span className="text-slate-500">
                Spent: ${gates.costWithinBudget.totalCostUsd.toFixed(4)}
              </span>
              <span className="text-slate-700 font-medium">
                Cap: ${gates.costWithinBudget.budgetCapUsd.toFixed(4)}
              </span>
            </div>
            <div className="w-full h-1.5 bg-slate-100 rounded-full overflow-hidden">
              <div
                className={`h-full rounded-full transition-all ${
                  gates.costWithinBudget.passed ? 'bg-blue-600' : 'bg-red-600'
                }`}
                style={{ width: `${costUtilizationPct}%` }}
              />
            </div>
          </div>
        </div>
      </section>

      {/* Baseline vs Candidate Scenario Diff Table */}
      <section className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Scenario Comparison Matrix
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Deterministic assertions and calibrated boolean checks across all executed cases
            </p>
          </div>
          <div className="text-xs font-mono tabular-nums text-slate-500">
            {summary.totalTokens.toLocaleString()} total tokens
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-500">
                <th className="py-2.5 px-4">Case</th>
                <th className="py-2.5 px-4">Suite · Fault</th>
                <th className="py-2.5 px-4">Baseline</th>
                <th className="py-2.5 px-4">Candidate</th>
                <th className="py-2.5 px-4">Assertions</th>
                <th className="py-2.5 px-4">Reason Code</th>
                <th className="py-2.5 px-4 text-right">Cost</th>
                <th className="py-2.5 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 text-sm">
              {candidateRun.results.map((res: CaseRunResult) => {
                const baseMatch = baselineRun?.results.find((b) => b.caseId === res.caseId);
                const passedAssertions = res.assertions.filter((a) => a.passed).length;
                const regressed = Boolean(baseMatch?.passed && !res.passed);

                return (
                  <tr
                    key={res.caseId}
                    className="hover:bg-slate-50/80 transition-colors"
                  >
                    <td className="py-3 px-4">
                      <div className="font-medium text-slate-900">{res.caseName}</div>
                      <div className="text-xs font-mono text-slate-500">{res.caseId}</div>
                    </td>
                    <td className="py-3 px-4 text-xs text-slate-600">
                      <span className="capitalize font-medium text-slate-700">{res.suite}</span>
                      <span className="mx-1.5 text-slate-300" aria-hidden="true">·</span>
                      <span className="font-mono text-slate-600">{res.faultType}</span>
                    </td>
                    <td className="py-3 px-4 text-xs">
                      {baseMatch ? (
                        <span
                          className={`inline-flex items-center gap-1 font-medium ${
                            baseMatch.passed ? 'text-emerald-700' : 'text-red-700'
                          }`}
                        >
                          {baseMatch.passed ? (
                            <CheckCircle2 className="w-3.5 h-3.5" />
                          ) : (
                            <XCircle className="w-3.5 h-3.5" />
                          )}
                          {baseMatch.passed ? 'Pass' : 'Fail'}
                        </span>
                      ) : (
                        <span className="text-slate-400">—</span>
                      )}
                    </td>
                    <td className="py-3 px-4 text-xs">
                      <div className="flex items-center gap-2">
                        <span
                          className={`inline-flex items-center gap-1 font-semibold ${
                            res.passed ? 'text-emerald-700' : 'text-red-700'
                          }`}
                        >
                          {res.passed ? (
                            <CheckCircle2 className="w-3.5 h-3.5" />
                          ) : (
                            <XCircle className="w-3.5 h-3.5" />
                          )}
                          {res.passed ? 'Pass' : 'Fail'}
                        </span>
                        {regressed && (
                          <span className="inline-flex items-center gap-1 text-amber-700 font-medium">
                            <AlertTriangle className="w-3.5 h-3.5" />
                            Regressed
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="py-3 px-4 font-mono tabular-nums text-xs text-slate-700">
                      {passedAssertions}/{res.assertions.length} checks
                    </td>
                    <td className="py-3 px-4 font-mono text-xs">
                      {res.reasonCode ? (
                        <span className="text-red-700 font-medium">{res.reasonCode}</span>
                      ) : (
                        <span className="text-slate-400">Nominal</span>
                      )}
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums text-xs text-slate-700">
                      ${res.costUsd.toFixed(4)}
                    </td>
                    <td className="py-3 px-4 text-right">
                      <div className="inline-flex items-center gap-3">
                        {!res.passed && (
                          <button
                            type="button"
                            onClick={() =>
                              onPromoteToRegression(
                                res.caseId,
                                res.reasonCode || 'ERR_PROMOTED_FAILURE',
                                candidateRun.runId
                              )
                            }
                            className="text-xs font-medium text-amber-700 hover:text-amber-900 whitespace-nowrap"
                          >
                            Promote Regression
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => onInspectTrace(candidateRun.runId, res.caseId)}
                          className="inline-flex items-center gap-1 text-xs font-medium text-blue-600 hover:text-blue-800 whitespace-nowrap"
                        >
                          Trace
                          <ArrowUpRight className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
