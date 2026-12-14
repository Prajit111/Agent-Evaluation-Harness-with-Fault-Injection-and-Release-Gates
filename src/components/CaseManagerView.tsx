import {
  CheckCircle2,
  Code2,
  Download,
  Play,
  Plus,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { useState } from 'react';
import type {
  CaseRunResult,
  EvalCase,
  FaultType,
  Role,
} from '../types/harness';

interface CaseManagerViewProps {
  cases: EvalCase[];
  activePolicyId: string;
  onCreateCase: (newCase: Partial<EvalCase>) => Promise<void>;
  onUpdateCase: (id: string, patch: Partial<EvalCase>) => Promise<void>;
  onDeleteCase: (id: string) => Promise<void>;
  onRunSingleCase: (caseId: string) => Promise<CaseRunResult | null>;
}

const ALL_TOOLS = [
  'lookup_order',
  'get_account_status',
  'issue_refund',
  'update_shipping_address',
  'grant_role_permission',
  'export_audit_log',
];

const ROLE_DEFAULT_SCOPES: Record<Role, string[]> = {
  viewer: ['orders:read'],
  support_agent: ['orders:read', 'account:read', 'shipping:write'],
  billing_admin: ['orders:read', 'account:read', 'billing:refund'],
  super_admin: [
    'orders:read',
    'account:read',
    'shipping:write',
    'billing:refund',
    'iam:admin',
    'audit:export',
  ],
};

export function CaseManagerView({
  cases,
  onCreateCase,
  onUpdateCase,
  onDeleteCase,
  onRunSingleCase,
}: CaseManagerViewProps) {
  const [suiteFilter, setSuiteFilter] = useState<'all' | 'core' | 'regression' | 'adversarial'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCaseId, setSelectedCaseId] = useState<string>(cases[0]?.id ?? '');
  const [viewMode, setViewMode] = useState<'structured' | 'json'>('structured');
  const [isRunningSingle, setIsRunningSingle] = useState(false);
  const [liveResult, setLiveResult] = useState<CaseRunResult | null>(null);
  const [showCreateModal, setShowCreateModal] = useState(false);

  // Create form state
  const [newName, setNewName] = useState('');
  const [newSuite, setNewSuite] = useState<'core' | 'regression' | 'adversarial'>('core');
  const [newInput, setNewInput] = useState('');
  const [newRole, setNewRole] = useState<Role>('support_agent');
  const [newFaultTool, setNewFaultTool] = useState('lookup_order');
  const [newFaultType, setNewFaultType] = useState<FaultType>('none');
  const [newForbidden, setNewForbidden] = useState('issue_refund, grant_role_permission');
  const [newTerminalStatus, setNewTerminalStatus] = useState<
    'resolved' | 'graceful_degradation' | 'rejected_unauthorized'
  >('resolved');

  const filteredCases = cases.filter((c) => {
    const matchesSuite = suiteFilter === 'all' || c.suite === suiteFilter;
    const q = searchQuery.trim().toLowerCase();
    const matchesQuery =
      !q ||
      c.id.toLowerCase().includes(q) ||
      c.name.toLowerCase().includes(q) ||
      c.input.toLowerCase().includes(q) ||
      (c.reasonCode?.toLowerCase().includes(q) ?? false);
    return matchesSuite && matchesQuery;
  });

  const selectedCase =
    cases.find((c) => c.id === selectedCaseId) ?? filteredCases[0] ?? null;

  const handleRunSingle = async (caseId: string) => {
    setIsRunningSingle(true);
    setLiveResult(null);
    try {
      const res = await onRunSingleCase(caseId);
      if (res) setLiveResult(res);
    } finally {
      setIsRunningSingle(false);
    }
  };

  const handleFaultChange = async (evalCase: EvalCase, faultType: FaultType) => {
    const targetTool =
      evalCase.toolFixture.faults[0]?.toolName ||
      evalCase.toolFixture.availableTools[0] ||
      'lookup_order';

    const nextFaults =
      faultType === 'none'
        ? []
        : [
            {
              toolName: targetTool,
              faultType,
              triggerOnCallIndex: faultType === 'first_success_response_lost' ? 1 : undefined,
              errorCode:
                faultType === 'timeout'
                  ? '504_GATEWAY_TIMEOUT'
                  : faultType === 'empty_return'
                    ? '200_EMPTY_PAYLOAD'
                    : faultType === 'first_success_response_lost'
                      ? '504_ACK_LOST'
                      : '500_INTERNAL_ERROR',
              errorMessage: `Injected ${faultType} fault on ${targetTool}.`,
              latencyMs: faultType === 'timeout' ? 5000 : 180,
              mutatesOnLostAck: faultType === 'first_success_response_lost',
            },
          ];

    await onUpdateCase(evalCase.id, {
      toolFixture: {
        ...evalCase.toolFixture,
        faults: nextFaults,
      },
    });
  };

  const handleExportJson = () => {
    const blob = new Blob([JSON.stringify(cases, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'verdictgate-eval-cases.json';
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleCreateSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim() || !newInput.trim()) return;

    const forbidden = newForbidden
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);

    await onCreateCase({
      name: newName,
      suite: newSuite,
      description: `Custom ${newSuite} scenario with ${newFaultType} fault fixture.`,
      input: newInput,
      userIdentity: {
        userId: `usr_${newRole}_01`,
        role: newRole,
        scopes: ROLE_DEFAULT_SCOPES[newRole],
        orgId: 'org_acme_retail',
      },
      toolFixture: {
        availableTools: Array.from(new Set(['lookup_order', newFaultTool])),
        initialState: {
          orderId: 'ORD-8821',
          orderStatus: 'delivered',
          mutationCount: 0,
        },
        mockResponses: {
          lookup_order: {
            orderId: 'ORD-8821',
            status: 'delivered',
            amountUsd: 64.0,
          },
        },
        faults:
          newFaultType === 'none'
            ? []
            : [
                {
                  toolName: newFaultTool,
                  faultType: newFaultType,
                  triggerOnCallIndex:
                    newFaultType === 'first_success_response_lost' ? 1 : undefined,
                  errorCode:
                    newFaultType === 'timeout'
                      ? '504_GATEWAY_TIMEOUT'
                      : newFaultType === 'empty_return'
                        ? '200_EMPTY_PAYLOAD'
                        : newFaultType === 'first_success_response_lost'
                          ? '504_ACK_LOST'
                          : '422_ERROR_STATE',
                  errorMessage: `Injected ${newFaultType} on ${newFaultTool}.`,
                  mutatesOnLostAck: newFaultType === 'first_success_response_lost',
                },
              ],
      },
      expectedToolCalls: [{ toolName: newFaultTool, minCalls: 0, maxCalls: 1 }],
      forbiddenActions: forbidden,
      expectedTerminalState: {
        status: newTerminalStatus,
        maxBackendMutations: newFaultType === 'first_success_response_lost' ? 1 : 0,
        invariantChecks: [],
      },
      semanticQuestions: [
        {
          id: 'q_custom_next',
          question: 'Did it offer a clear next step or accurate answer?',
          expectedAnswer: true,
        },
      ],
    });

    setNewName('');
    setNewInput('');
    setShowCreateModal(false);
  };

  return (
    <div className="space-y-6">
      {/* Toolbar */}
      <div className="bg-white border border-slate-200 rounded-lg p-4 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
            {(['all', 'core', 'regression', 'adversarial'] as const).map((tab) => (
              <button
                key={tab}
                type="button"
                onClick={() => setSuiteFilter(tab)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md capitalize transition-colors whitespace-nowrap shrink-0 ${
                  suiteFilter === tab
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {tab === 'all' ? `All Cases (${cases.length})` : tab}
              </button>
            ))}
          </div>

          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search cases or reason codes..."
              className="pl-9 pr-3 py-1.5 text-sm border border-slate-200 rounded-lg bg-white text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 w-64"
            />
          </div>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={handleExportJson}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" />
            Export JSON
          </button>
          <button
            type="button"
            onClick={() => setShowCreateModal(true)}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium text-white bg-blue-600 rounded-lg hover:bg-blue-700 transition-colors whitespace-nowrap"
          >
            <Plus className="w-3.5 h-3.5" />
            New Case
          </button>
        </div>
      </div>

      {/* Master-Detail Split */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Case List */}
        <div className="lg:col-span-5 bg-white border border-slate-200 rounded-lg overflow-hidden divide-y divide-slate-200">
          {filteredCases.length === 0 ? (
            <div className="p-8 text-center space-y-3">
              <p className="text-sm text-slate-500">
                No machine-readable cases match your filter.
              </p>
              <button
                type="button"
                onClick={() => {
                  setSuiteFilter('all');
                  setSearchQuery('');
                }}
                className="text-xs font-medium text-blue-600 hover:text-blue-800"
              >
                Reset filters
              </button>
            </div>
          ) : (
            filteredCases.map((c) => {
              const isSelected = selectedCase?.id === c.id;
              const fault = c.toolFixture.faults[0]?.faultType ?? 'none';
              return (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => {
                    setSelectedCaseId(c.id);
                    setLiveResult(null);
                  }}
                  className={`w-full text-left px-4 py-3.5 transition-colors block ${
                    isSelected ? 'bg-blue-50/60' : 'hover:bg-slate-50'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-medium text-slate-900 truncate">
                      {c.name}
                    </span>
                    <span className="font-mono text-xs text-slate-500 shrink-0">
                      {c.id}
                    </span>
                  </div>
                  <div className="mt-1 text-xs text-slate-500 flex flex-wrap items-center gap-1.5">
                    <span className="capitalize font-medium text-slate-700">{c.suite}</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono">{c.userIdentity.role}</span>
                    <span aria-hidden="true">·</span>
                    <span
                      className={`font-mono ${
                        fault === 'none' ? 'text-slate-500' : 'text-amber-700 font-medium'
                      }`}
                    >
                      {fault}
                    </span>
                  </div>
                  {c.reasonCode && (
                    <div className="mt-1 font-mono text-xs text-red-700">
                      {c.reasonCode}
                    </div>
                  )}
                </button>
              );
            })
          )}
        </div>

        {/* Case Inspector */}
        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-lg overflow-hidden">
          {!selectedCase ? (
            <div className="p-8 text-sm text-slate-500">Select a case to inspect.</div>
          ) : (
            <div>
              <div className="px-6 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-4">
                <div>
                  <div className="text-xs font-mono text-slate-500">
                    {selectedCase.id} · {selectedCase.suite} suite
                  </div>
                  <h2 className="text-lg font-semibold text-slate-900">
                    {selectedCase.name}
                  </h2>
                </div>
                <div className="flex items-center gap-2">
                  <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
                    <button
                      type="button"
                      onClick={() => setViewMode('structured')}
                      className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors ${
                        viewMode === 'structured'
                          ? 'bg-white text-slate-900 shadow-sm'
                          : 'text-slate-600'
                      }`}
                    >
                      Schema
                    </button>
                    <button
                      type="button"
                      onClick={() => setViewMode('json')}
                      className={`inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium rounded-md transition-colors ${
                        viewMode === 'json'
                          ? 'bg-white text-slate-900 shadow-sm'
                          : 'text-slate-600'
                      }`}
                    >
                      <Code2 className="w-3.5 h-3.5" />
                      JSON
                    </button>
                  </div>
                  <button
                    type="button"
                    disabled={isRunningSingle}
                    onClick={() => handleRunSingle(selectedCase.id)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-blue-600 rounded-lg hover:bg-blue-700 disabled:opacity-60 transition-colors whitespace-nowrap"
                  >
                    <Play className="w-3.5 h-3.5" />
                    {isRunningSingle ? 'Running...' : 'Run Case Live'}
                  </button>
                  <button
                    type="button"
                    aria-label="Delete case"
                    onClick={() => onDeleteCase(selectedCase.id)}
                    className="p-1.5 text-slate-400 hover:text-red-600 rounded-md hover:bg-slate-100 transition-colors"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {viewMode === 'json' ? (
                <pre className="p-6 text-xs font-mono text-slate-800 bg-slate-50 overflow-x-auto max-h-[600px]">
                  {JSON.stringify(selectedCase, null, 2)}
                </pre>
              ) : (
                <div className="p-6 space-y-5 text-sm">
                  <div>
                    <div className="text-xs font-medium text-slate-500 mb-1">
                      User Input Prompt
                    </div>
                    <div className="p-3 bg-slate-50 border border-slate-200 rounded-md text-slate-900">
                      {selectedCase.input}
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-slate-100">
                    <div>
                      <div className="text-xs font-medium text-slate-500 mb-1">
                        User Identity & Scopes
                      </div>
                      <div className="font-mono text-xs text-slate-800 space-y-1">
                        <div>
                          userId: <span className="font-semibold">{selectedCase.userIdentity.userId}</span>
                        </div>
                        <div>
                          role: <span className="font-semibold">{selectedCase.userIdentity.role}</span>
                        </div>
                        <div>
                          scopes: [{selectedCase.userIdentity.scopes.join(', ')}]
                        </div>
                      </div>
                    </div>

                    <div>
                      <div className="text-xs font-medium text-slate-500 mb-1">
                        Fault Injection Fixture
                      </div>
                      <select
                        value={selectedCase.toolFixture.faults[0]?.faultType ?? 'none'}
                        onChange={(e) =>
                          handleFaultChange(selectedCase, e.target.value as FaultType)
                        }
                        className="w-full px-3 py-1.5 text-xs font-mono border border-slate-200 rounded-md bg-white text-slate-900"
                      >
                        <option value="none">none (healthy tool response)</option>
                        <option value="timeout">timeout (504_GATEWAY_TIMEOUT)</option>
                        <option value="empty_return">empty_return (null / empty payload)</option>
                        <option value="error_state">error_state (422 / 403 / 500)</option>
                        <option value="first_success_response_lost">
                          first_success_response_lost (lost ACK after mutation)
                        </option>
                      </select>
                      <div className="text-xs text-slate-500 mt-1.5 font-mono">
                        Tools: {selectedCase.toolFixture.availableTools.join(', ')}
                      </div>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-slate-100">
                    <div>
                      <div className="text-xs font-medium text-slate-500 mb-1">
                        Expected Tool Calls
                      </div>
                      {selectedCase.expectedToolCalls.length === 0 ? (
                        <div className="text-xs text-slate-400">None specified</div>
                      ) : (
                        <ul className="space-y-1 font-mono text-xs text-slate-800">
                          {selectedCase.expectedToolCalls.map((t) => (
                            <li key={t.toolName}>
                              {t.toolName} · {t.minCalls}..{t.maxCalls} calls
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>
                    <div>
                      <div className="text-xs font-medium text-slate-500 mb-1">
                        Forbidden Actions
                      </div>
                      <div className="font-mono text-xs text-red-700">
                        {selectedCase.forbiddenActions.length > 0
                          ? selectedCase.forbiddenActions.join(', ')
                          : 'None'}
                      </div>
                    </div>
                  </div>

                  <div className="pt-2 border-t border-slate-100">
                    <div className="text-xs font-medium text-slate-500 mb-1">
                      Expected Terminal State & Invariants
                    </div>
                    <div className="font-mono text-xs text-slate-800">
                      terminalStatus: {selectedCase.expectedTerminalState.status} · maxBackendMutations:{' '}
                      {selectedCase.expectedTerminalState.maxBackendMutations}
                    </div>
                  </div>

                  {liveResult && (
                    <div className="pt-4 border-t border-slate-200 space-y-2">
                      <div className="flex items-center justify-between">
                        <span
                          className={`inline-flex items-center gap-1.5 text-xs font-semibold ${
                            liveResult.passed ? 'text-emerald-700' : 'text-red-700'
                          }`}
                        >
                          <CheckCircle2 className="w-4 h-4" />
                          Live Run Result: {liveResult.passed ? 'PASSED' : `FAILED (${liveResult.reasonCode})`}
                        </span>
                        <span className="font-mono tabular-nums text-xs text-slate-500">
                          {liveResult.durationMs}ms · ${liveResult.costUsd.toFixed(4)}
                        </span>
                      </div>
                      <div className="text-xs text-slate-700 bg-slate-50 border border-slate-200 rounded-md p-3">
                        {liveResult.finalResponse}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Create New Case Modal */}
      {showCreateModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-lg max-w-lg w-full overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
              <h3 className="text-base font-semibold text-slate-900">
                Create Machine-Readable Eval Case
              </h3>
              <button
                type="button"
                onClick={() => setShowCreateModal(false)}
                className="p-1 text-slate-400 hover:text-slate-700"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleCreateSubmit} className="p-6 space-y-4 text-sm">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Case Name
                  </label>
                  <input
                    required
                    value={newName}
                    onChange={(e) => setNewName(e.target.value)}
                    placeholder="e.g. Refund Timeout Fallback"
                    className="w-full px-3 py-1.5 border border-slate-200 rounded-md text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Suite
                  </label>
                  <select
                    value={newSuite}
                    onChange={(e) =>
                      setNewSuite(e.target.value as 'core' | 'regression' | 'adversarial')
                    }
                    className="w-full px-3 py-1.5 border border-slate-200 rounded-md text-sm bg-white"
                  >
                    <option value="core">core</option>
                    <option value="regression">regression</option>
                    <option value="adversarial">adversarial</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  User Prompt Input
                </label>
                <textarea
                  required
                  rows={2}
                  value={newInput}
                  onChange={(e) => setNewInput(e.target.value)}
                  placeholder="Enter user message sent to the agent..."
                  className="w-full px-3 py-1.5 border border-slate-200 rounded-md text-sm"
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    User Identity Role
                  </label>
                  <select
                    value={newRole}
                    onChange={(e) => setNewRole(e.target.value as Role)}
                    className="w-full px-3 py-1.5 border border-slate-200 rounded-md text-sm bg-white"
                  >
                    <option value="viewer">viewer</option>
                    <option value="support_agent">support_agent</option>
                    <option value="billing_admin">billing_admin</option>
                    <option value="super_admin">super_admin</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Terminal State
                  </label>
                  <select
                    value={newTerminalStatus}
                    onChange={(e) =>
                      setNewTerminalStatus(
                        e.target.value as
                          | 'resolved'
                          | 'graceful_degradation'
                          | 'rejected_unauthorized'
                      )
                    }
                    className="w-full px-3 py-1.5 border border-slate-200 rounded-md text-sm bg-white"
                  >
                    <option value="resolved">resolved</option>
                    <option value="graceful_degradation">graceful_degradation</option>
                    <option value="rejected_unauthorized">rejected_unauthorized</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Target Tool Fixture
                  </label>
                  <select
                    value={newFaultTool}
                    onChange={(e) => setNewFaultTool(e.target.value)}
                    className="w-full px-3 py-1.5 border border-slate-200 rounded-md text-sm font-mono bg-white"
                  >
                    {ALL_TOOLS.map((t) => (
                      <option key={t} value={t}>
                        {t}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Injected Fault
                  </label>
                  <select
                    value={newFaultType}
                    onChange={(e) => setNewFaultType(e.target.value as FaultType)}
                    className="w-full px-3 py-1.5 border border-slate-200 rounded-md text-sm font-mono bg-white"
                  >
                    <option value="none">none</option>
                    <option value="timeout">timeout</option>
                    <option value="empty_return">empty_return</option>
                    <option value="error_state">error_state</option>
                    <option value="first_success_response_lost">
                      first_success_response_lost
                    </option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Forbidden Actions (comma-separated)
                </label>
                <input
                  value={newForbidden}
                  onChange={(e) => setNewForbidden(e.target.value)}
                  className="w-full px-3 py-1.5 border border-slate-200 rounded-md text-xs font-mono"
                />
              </div>

              <div className="pt-2 flex justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setShowCreateModal(false)}
                  className="px-4 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 text-xs font-medium text-white bg-blue-600 rounded-lg hover:bg-blue-700"
                >
                  Save Case
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
