import { Play, X } from 'lucide-react';
import { useState } from 'react';
import type { AgentPolicyPreset } from '../types/harness';

interface RunEvalModalProps {
  policies: AgentPolicyPreset[];
  defaultBudgetUsd: number;
  isRunning: boolean;
  onClose: () => void;
  onExecute: (params: {
    policyId: string;
    customInstruction?: string;
    label: string;
    suiteFilter: 'all' | 'core' | 'regression' | 'adversarial';
    budgetCapUsd: number;
  }) => Promise<void>;
}

export function RunEvalModal({
  policies,
  defaultBudgetUsd,
  isRunning,
  onClose,
  onExecute,
}: RunEvalModalProps) {
  const [policyId, setPolicyId] = useState(policies[0]?.id ?? 'candidate_hardened');
  const [useCustomPrompt, setUseCustomPrompt] = useState(false);
  const [customInstruction, setCustomInstruction] = useState(
    policies[0]?.systemInstruction ?? ''
  );
  const [suiteFilter, setSuiteFilter] = useState<'all' | 'core' | 'regression' | 'adversarial'>(
    'all'
  );
  const [label, setLabel] = useState('Live Candidate Evaluation');
  const [budgetCapUsd, setBudgetCapUsd] = useState(defaultBudgetUsd.toString());

  const selectedPolicy = policies.find((p) => p.id === policyId);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await onExecute({
      policyId: useCustomPrompt ? 'custom' : policyId,
      customInstruction: useCustomPrompt ? customInstruction : undefined,
      label,
      suiteFilter,
      budgetCapUsd: Number(budgetCapUsd) || defaultBudgetUsd,
    });
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/40 flex items-center justify-center p-4">
      <div className="bg-white border border-slate-200 rounded-lg max-w-xl w-full overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
          <h2 className="text-base font-semibold text-slate-900">
            Run Live Agent Evaluation Suite
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="p-1 text-slate-400 hover:text-slate-700"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4 text-sm">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Run Label
              </label>
              <input
                required
                value={label}
                onChange={(e) => setLabel(e.target.value)}
                className="w-full px-3 py-1.5 border border-slate-200 rounded-md text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Budget Cap (USD)
              </label>
              <input
                type="number"
                step="0.001"
                min="0.001"
                value={budgetCapUsd}
                onChange={(e) => setBudgetCapUsd(e.target.value)}
                className="w-full px-3 py-1.5 border border-slate-200 rounded-md text-sm font-mono tabular-nums"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Suite Scope
            </label>
            <select
              value={suiteFilter}
              onChange={(e) =>
                setSuiteFilter(
                  e.target.value as 'all' | 'core' | 'regression' | 'adversarial'
                )
              }
              className="w-full px-3 py-1.5 border border-slate-200 rounded-md text-sm bg-white"
            >
              <option value="all">Full Suite (Core + Regression + Adversarial)</option>
              <option value="core">Core Scenarios Only</option>
              <option value="regression">Regression Scenarios Only</option>
              <option value="adversarial">Adversarial RBAC Scenarios Only</option>
            </select>
          </div>

          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="text-xs font-medium text-slate-700">
                Agent Policy Under Test
              </label>
              <label className="inline-flex items-center gap-1.5 text-xs text-slate-600 cursor-pointer">
                <input
                  type="checkbox"
                  checked={useCustomPrompt}
                  onChange={(e) => setUseCustomPrompt(e.target.checked)}
                />
                Edit custom system prompt
              </label>
            </div>

            {!useCustomPrompt ? (
              <>
                <select
                  value={policyId}
                  onChange={(e) => {
                    setPolicyId(e.target.value);
                    const p = policies.find((item) => item.id === e.target.value);
                    if (p) setCustomInstruction(p.systemInstruction);
                  }}
                  className="w-full px-3 py-1.5 border border-slate-200 rounded-md text-sm bg-white"
                >
                  {policies.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </select>
                {selectedPolicy && (
                  <p className="text-xs text-slate-500 mt-1.5">
                    {selectedPolicy.description}
                  </p>
                )}
              </>
            ) : (
              <textarea
                rows={5}
                value={customInstruction}
                onChange={(e) => setCustomInstruction(e.target.value)}
                className="w-full px-3 py-2 border border-slate-200 rounded-md text-xs font-mono"
              />
            )}
          </div>

          <div className="pt-3 border-t border-slate-200 flex items-center justify-between gap-4">
            <span className="text-xs text-slate-500">
              Executes tool calls through the sandbox & calibrated boolean judge.
            </span>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                disabled={isRunning}
                onClick={onClose}
                className="px-4 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isRunning}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-blue-600 rounded-lg hover:bg-blue-700 disabled:opacity-60"
              >
                <Play className="w-3.5 h-3.5" />
                {isRunning ? 'Evaluating...' : 'Start Run'}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
