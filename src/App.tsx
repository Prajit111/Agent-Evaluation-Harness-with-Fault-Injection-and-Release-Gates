import { AlertCircle, RotateCcw } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { CaseManagerView } from './components/CaseManagerView';
import { FaultMatrixView } from './components/FaultMatrixView';
import { JudgeCalibrationView } from './components/JudgeCalibrationView';
import { ReleaseGatesView } from './components/ReleaseGatesView';
import { RunEvalModal } from './components/RunEvalModal';
import { TraceInspectorView } from './components/TraceInspectorView';
import type {
  CalibrationMetrics,
  CaseRunResult,
  EvalCase,
  HarnessState,
} from './types/harness';

type ActiveTab = 'gates' | 'cases' | 'faults' | 'calibration' | 'traces';

export default function App() {
  const [state, setState] = useState<HarnessState | null>(null);
  const [calibrationMetrics, setCalibrationMetrics] =
    useState<CalibrationMetrics | null>(null);
  const [activeTab, setActiveTab] = useState<ActiveTab>('gates');
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [noticeMsg, setNoticeMsg] = useState<string | null>(null);

  const [traceRunId, setTraceRunId] = useState<string>('');
  const [traceCaseId, setTraceCaseId] = useState<string>('');
  const [showRunModal, setShowRunModal] = useState(false);
  const [isRunningEval, setIsRunningEval] = useState(false);
  const [isJudgingCalibration, setIsJudgingCalibration] = useState(false);

  const showNotice = (msg: string) => {
    setNoticeMsg(msg);
    setTimeout(() => {
      setNoticeMsg((curr) => (curr === msg ? null : curr));
    }, 4500);
  };

  const fetchHarnessState = useCallback(async () => {
    try {
      setLoading(true);
      setErrorMsg(null);
      const res = await fetch('/api/harness/state');
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to load harness state');
      setState(data.state);
      setCalibrationMetrics(data.calibrationMetrics);
      setTraceRunId((prev) => prev || data.state.activeCandidateRunId);
      setTraceCaseId(
        (prev) => prev || data.state.cases[0]?.id || 'CASE-101'
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to reach harness API');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchHarnessState();
  }, [fetchHarnessState]);

  const handleConfigChange = async (patch: {
    baselineRunId?: string;
    activeCandidateRunId?: string;
    budgetCapUsd?: number;
  }) => {
    try {
      setErrorMsg(null);
      const res = await fetch('/api/harness/config', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(patch),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to update configuration');
      setState(data.state);
      if (patch.activeCandidateRunId) {
        setTraceRunId(patch.activeCandidateRunId);
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to update settings');
    }
  };

  const handleRunEvaluation = async (params: {
    policyId: string;
    customInstruction?: string;
    label: string;
    suiteFilter: 'all' | 'core' | 'regression' | 'adversarial';
    budgetCapUsd: number;
  }) => {
    try {
      setIsRunningEval(true);
      setErrorMsg(null);
      const res = await fetch('/api/eval/run', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(params),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Evaluation run failed');
      setState(data.state);
      setTraceRunId(data.run.runId);
      setShowRunModal(false);
      setActiveTab('gates');
      showNotice(
        `Completed ${data.run.label}: ${data.run.releaseGateReport.overallDecision} (${data.run.summary.passedCases}/${data.run.summary.totalCases} passed)`
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Evaluation run failed');
    } finally {
      setIsRunningEval(false);
    }
  };

  const handleCreateCase = async (newCase: Partial<EvalCase>) => {
    try {
      setErrorMsg(null);
      const res = await fetch('/api/cases', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(newCase),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to create case');
      setState(data.state);
      showNotice(`Created evaluation case ${data.caseItem.id}`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to create case');
    }
  };

  const handleUpdateCase = async (id: string, patch: Partial<EvalCase>) => {
    try {
      setErrorMsg(null);
      const res = await fetch(`/api/cases/${encodeURIComponent(id)}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(patch),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to update case');
      setState(data.state);
      showNotice(`Updated fixture on ${id}`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to update case');
    }
  };

  const handleDeleteCase = async (id: string) => {
    try {
      setErrorMsg(null);
      const res = await fetch(`/api/cases/${encodeURIComponent(id)}`, {
        method: 'DELETE',
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to delete case');
      setState(data.state);
      showNotice(`Removed case ${id}`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to delete case');
    }
  };

  const handleRunSingleCase = async (caseId: string): Promise<CaseRunResult | null> => {
    try {
      setErrorMsg(null);
      const activeRun = state?.runs.find(
        (r) => r.runId === state.activeCandidateRunId
      );
      const res = await fetch('/api/eval/run-single', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          caseId,
          policyId: activeRun?.policyId || 'candidate_hardened',
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Single case execution failed');
      return data.result as CaseRunResult;
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Single case execution failed');
      return null;
    }
  };

  const handlePromoteToRegression = async (
    caseId: string,
    reasonCode: string,
    runId: string
  ) => {
    try {
      setErrorMsg(null);
      const res = await fetch('/api/cases/promote', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ caseId, reasonCode, runId }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to promote regression');
      setState(data.state);
      showNotice(`Promoted ${caseId} (${reasonCode}) to permanent regression set`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to promote case');
    }
  };

  const handleUpdateHumanLabel = async (
    id: string,
    humanLabel: boolean | null
  ) => {
    try {
      setErrorMsg(null);
      const res = await fetch(`/api/calibration/${encodeURIComponent(id)}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ humanLabel, labeledBy: 'Lead Engineer' }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to save human label');
      setState(data.state);
      setCalibrationMetrics(data.calibrationMetrics);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to save label');
    }
  };

  const handleRunLiveJudge = async () => {
    try {
      setIsJudgingCalibration(true);
      setErrorMsg(null);
      const res = await fetch('/api/calibration/judge', { method: 'POST' });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Gemini judge calibration failed');
      setState(data.state);
      setCalibrationMetrics(data.calibrationMetrics);
      showNotice(
        `Calibrated Gemini judge across ${data.calibrationMetrics.totalSamples} samples (${data.calibrationMetrics.disagreementRatePct}% disagreement)`
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Judge calibration failed');
    } finally {
      setIsJudgingCalibration(false);
    }
  };

  const handleResetHarness = async () => {
    try {
      setErrorMsg(null);
      const res = await fetch('/api/harness/reset', { method: 'POST' });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to reset harness');
      setState(data.state);
      setCalibrationMetrics(data.calibrationMetrics);
      setTraceRunId(data.state.activeCandidateRunId);
      setTraceCaseId(data.state.cases[0]?.id ?? 'CASE-101');
      showNotice('Restored initial evaluation harness suite and calibration set');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Reset failed');
    }
  };

  const candidateRun =
    state?.runs.find((r) => r.runId === state.activeCandidateRunId) ??
    state?.runs[0] ??
    null;
  const baselineRun =
    state?.runs.find((r) => r.runId === state.baselineRunId) ?? null;

  const navItems: Array<{ id: ActiveTab; label: string }> = [
    { id: 'gates', label: 'Release Gates' },
    { id: 'cases', label: 'Test Cases' },
    { id: 'faults', label: 'Fault Matrix' },
    { id: 'calibration', label: 'Judge Calibration' },
    { id: 'traces', label: 'Trace Inspector' },
  ];

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-slate-900">
      {/* Strict 3-zone Top Bar Contract */}
      <header className="bg-white border-b border-slate-200 sticky top-0 z-30">
        <div className="max-w-[1400px] mx-auto px-6 h-16 flex items-center justify-between gap-8">
          {/* Zone 1: Single-element Brand Wordmark */}
          <a
            href="#top"
            onClick={(e) => {
              e.preventDefault();
              setActiveTab('gates');
            }}
            className="font-display text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0"
          >
            VerdictGate
          </a>

          {/* Zone 2: 5 Single-Line Text Nav Links */}
          <nav
            aria-label="Primary"
            className="hidden md:flex items-center gap-6 text-sm font-medium"
          >
            {navItems.map((item) => {
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`py-5 border-b-2 transition-colors whitespace-nowrap shrink-0 ${
                    isActive
                      ? 'border-blue-600 text-slate-900'
                      : 'border-transparent text-slate-500 hover:text-slate-900'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: 1 Primary Action Button */}
          <div className="shrink-0">
            <button
              type="button"
              onClick={() => setShowRunModal(true)}
              className="px-4 py-2 text-xs font-medium text-white bg-blue-600 rounded-lg hover:bg-blue-700 transition-colors whitespace-nowrap shrink-0"
            >
              Run Evaluation
            </button>
          </div>
        </div>

        {/* Mobile Nav Fallback */}
        <div className="md:hidden border-t border-slate-200 px-4 py-2 flex items-center gap-4 overflow-x-auto text-xs font-medium">
          {navItems.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setActiveTab(item.id)}
              className={`py-1 whitespace-nowrap shrink-0 ${
                activeTab === item.id ? 'text-blue-600 font-semibold' : 'text-slate-600'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      </header>

      <main className="max-w-[1400px] mx-auto px-6 py-6 space-y-6">
        {/* Workspace Control Strip (below top bar) */}
        {state && (
          <div className="bg-white border border-slate-200 rounded-lg px-5 py-3 flex flex-wrap items-center justify-between gap-4">
            <div className="flex flex-wrap items-center gap-5 text-xs">
              <div className="flex items-center gap-2">
                <label htmlFor="candidate-select" className="text-slate-500 font-medium">
                  Candidate Run
                </label>
                <select
                  id="candidate-select"
                  value={state.activeCandidateRunId}
                  onChange={(e) =>
                    handleConfigChange({ activeCandidateRunId: e.target.value })
                  }
                  className="px-2.5 py-1.5 border border-slate-200 rounded-md bg-white text-slate-900 font-medium"
                >
                  {state.runs.map((r) => (
                    <option key={r.runId} value={r.runId}>
                      {r.label} ({r.releaseGateReport.overallDecision})
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex items-center gap-2">
                <label htmlFor="baseline-select" className="text-slate-500 font-medium">
                  Baseline Run
                </label>
                <select
                  id="baseline-select"
                  value={state.baselineRunId}
                  onChange={(e) =>
                    handleConfigChange({ baselineRunId: e.target.value })
                  }
                  className="px-2.5 py-1.5 border border-slate-200 rounded-md bg-white text-slate-900"
                >
                  {state.runs.map((r) => (
                    <option key={r.runId} value={r.runId}>
                      {r.label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex items-center gap-2">
                <label htmlFor="budget-input" className="text-slate-500 font-medium">
                  Budget Cap ($)
                </label>
                <input
                  id="budget-input"
                  type="number"
                  step="0.005"
                  min="0.001"
                  value={state.budgetCapUsd}
                  onChange={(e) => {
                    const val = Number(e.target.value);
                    if (val > 0) handleConfigChange({ budgetCapUsd: val });
                  }}
                  className="w-24 px-2.5 py-1.5 border border-slate-200 rounded-md bg-white text-slate-900 font-mono tabular-nums"
                />
              </div>
            </div>

            <button
              type="button"
              onClick={handleResetHarness}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-slate-900 transition-colors whitespace-nowrap"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Reset Suite
            </button>
          </div>
        )}

        {/* Explicit Error Banner */}
        {errorMsg && (
          <div
            role="alert"
            className="bg-red-50 border border-red-200 text-red-800 rounded-lg px-4 py-3 flex items-center justify-between gap-4 text-sm"
          >
            <div className="flex items-center gap-2.5">
              <AlertCircle className="w-4 h-4 text-red-600 shrink-0" />
              <span>{errorMsg}</span>
            </div>
            <button
              type="button"
              onClick={() => setErrorMsg(null)}
              className="text-xs font-medium text-red-700 hover:text-red-900"
            >
              Dismiss
            </button>
          </div>
        )}

        {/* Operation Feedback Notice */}
        {noticeMsg && (
          <div className="bg-blue-50 border border-blue-200 text-blue-900 rounded-lg px-4 py-2.5 text-xs font-medium">
            {noticeMsg}
          </div>
        )}

        {/* Loading Skeleton */}
        {loading || !state || !candidateRun ? (
          <div className="space-y-6">
            <div className="h-32 bg-white border border-slate-200 rounded-lg animate-pulse" />
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              <div className="h-44 bg-white border border-slate-200 rounded-lg animate-pulse" />
              <div className="h-44 bg-white border border-slate-200 rounded-lg animate-pulse" />
              <div className="h-44 bg-white border border-slate-200 rounded-lg animate-pulse" />
            </div>
          </div>
        ) : (
          <>
            {activeTab === 'gates' && (
              <ReleaseGatesView
                candidateRun={candidateRun}
                baselineRun={baselineRun}
                onInspectTrace={(runId, caseId) => {
                  setTraceRunId(runId);
                  setTraceCaseId(caseId);
                  setActiveTab('traces');
                }}
                onPromoteToRegression={handlePromoteToRegression}
              />
            )}

            {activeTab === 'cases' && (
              <CaseManagerView
                cases={state.cases}
                activePolicyId={candidateRun.policyId}
                onCreateCase={handleCreateCase}
                onUpdateCase={handleUpdateCase}
                onDeleteCase={handleDeleteCase}
                onRunSingleCase={handleRunSingleCase}
              />
            )}

            {activeTab === 'faults' && (
              <FaultMatrixView
                cases={state.cases}
                candidateRun={candidateRun}
                baselineRun={baselineRun}
                onInspectTrace={(runId, caseId) => {
                  setTraceRunId(runId);
                  setTraceCaseId(caseId);
                  setActiveTab('traces');
                }}
                onPromoteToRegression={handlePromoteToRegression}
              />
            )}

            {activeTab === 'calibration' && calibrationMetrics && (
              <JudgeCalibrationView
                samples={state.calibrationSamples}
                metrics={calibrationMetrics}
                isJudging={isJudgingCalibration}
                onUpdateHumanLabel={handleUpdateHumanLabel}
                onRunLiveJudge={handleRunLiveJudge}
              />
            )}

            {activeTab === 'traces' && (
              <TraceInspectorView
                runs={state.runs}
                cases={state.cases}
                selectedRunId={traceRunId}
                selectedCaseId={traceCaseId}
                onSelectRun={setTraceRunId}
                onSelectCase={setTraceCaseId}
                onPromoteToRegression={handlePromoteToRegression}
              />
            )}
          </>
        )}
      </main>

      {showRunModal && state && (
        <RunEvalModal
          policies={state.policies}
          defaultBudgetUsd={state.budgetCapUsd}
          isRunning={isRunningEval}
          onClose={() => setShowRunModal(false)}
          onExecute={handleRunEvaluation}
        />
      )}
    </div>
  );
}
