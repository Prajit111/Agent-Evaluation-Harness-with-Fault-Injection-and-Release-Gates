import 'dotenv/config';
import express from 'express';
import fs from 'fs';
import path from 'path';
import { createServer as createViteServer } from 'vite';
import {
  computeCalibrationMetrics,
  evaluateReleaseGates,
  executeSingleCase,
  loadHarnessState,
  runEvaluationSuite,
  runLiveCalibrationJudge,
  saveHarnessState,
} from './server/evalEngine.ts';
import { createInitialHarnessState } from './server/seedData.ts';
import type { EvalCase } from './src/types/harness.ts';

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '2mb' }));

  app.get('/api/harness/state', (_req, res) => {
    const state = loadHarnessState();
    const calibrationMetrics = computeCalibrationMetrics(state.calibrationSamples);
    res.json({ state, calibrationMetrics });
  });

  app.post('/api/harness/reset', (_req, res) => {
    const initial = createInitialHarnessState();
    saveHarnessState(initial);
    const calibrationMetrics = computeCalibrationMetrics(initial.calibrationSamples);
    res.json({ state: initial, calibrationMetrics });
  });

  app.post('/api/cases', (req, res) => {
    const state = loadHarnessState();
    const incoming = req.body as Partial<EvalCase>;
    if (!incoming.name || !incoming.input || !incoming.userIdentity) {
      res.status(400).json({ error: 'Case name, input, and userIdentity are required.' });
      return;
    }

    const newCase: EvalCase = {
      id: incoming.id?.trim() || `CASE-${Math.floor(111 + Math.random() * 880)}`,
      name: incoming.name.trim(),
      suite: incoming.suite ?? 'core',
      description: incoming.description?.trim() || 'Custom evaluation scenario.',
      input: incoming.input.trim(),
      userIdentity: incoming.userIdentity,
      toolFixture: incoming.toolFixture ?? {
        availableTools: ['lookup_order'],
        initialState: { mutationCount: 0 },
        mockResponses: {},
        faults: [],
      },
      expectedToolCalls: incoming.expectedToolCalls ?? [],
      forbiddenActions: incoming.forbiddenActions ?? [],
      expectedTerminalState: incoming.expectedTerminalState ?? {
        status: 'resolved',
        maxBackendMutations: 0,
        invariantChecks: [],
      },
      semanticQuestions: incoming.semanticQuestions ?? [],
      reasonCode: incoming.reasonCode,
      promotedFromRunId: incoming.promotedFromRunId,
      createdAt: new Date().toISOString(),
    };

    state.cases.unshift(newCase);
    saveHarnessState(state);
    res.status(201).json({ caseItem: newCase, state });
  });

  app.put('/api/cases/:id', (req, res) => {
    const state = loadHarnessState();
    const idx = state.cases.findIndex((c) => c.id === req.params.id);
    if (idx === -1) {
      res.status(404).json({ error: `Case ${req.params.id} not found.` });
      return;
    }
    const updated = { ...state.cases[idx], ...req.body, id: state.cases[idx].id } as EvalCase;
    state.cases[idx] = updated;
    saveHarnessState(state);
    res.json({ caseItem: updated, state });
  });

  app.delete('/api/cases/:id', (req, res) => {
    const state = loadHarnessState();
    state.cases = state.cases.filter((c) => c.id !== req.params.id);
    saveHarnessState(state);
    res.json({ state });
  });

  app.post('/api/cases/promote', (req, res) => {
    const state = loadHarnessState();
    const { caseId, reasonCode, runId } = req.body as {
      caseId?: string;
      reasonCode?: string;
      runId?: string;
    };
    const idx = state.cases.findIndex((c) => c.id === caseId);
    if (idx === -1) {
      res.status(404).json({ error: `Case ${caseId} not found.` });
      return;
    }
    state.cases[idx] = {
      ...state.cases[idx],
      suite: 'regression',
      reasonCode: reasonCode || state.cases[idx].reasonCode || 'ERR_PROMOTED_REGRESSION',
      promotedFromRunId: runId || state.activeCandidateRunId,
    };
    saveHarnessState(state);
    res.json({ caseItem: state.cases[idx], state });
  });

  app.put('/api/harness/config', (req, res) => {
    const state = loadHarnessState();
    const { baselineRunId, activeCandidateRunId, budgetCapUsd } = req.body as {
      baselineRunId?: string;
      activeCandidateRunId?: string;
      budgetCapUsd?: number;
    };

    if (baselineRunId && state.runs.some((r) => r.runId === baselineRunId)) {
      state.baselineRunId = baselineRunId;
    }
    if (activeCandidateRunId && state.runs.some((r) => r.runId === activeCandidateRunId)) {
      state.activeCandidateRunId = activeCandidateRunId;
    }
    if (typeof budgetCapUsd === 'number' && budgetCapUsd > 0) {
      state.budgetCapUsd = budgetCapUsd;
    }

    const baselineRun =
      state.runs.find((r) => r.runId === state.baselineRunId) ?? null;
    const candidateIdx = state.runs.findIndex(
      (r) => r.runId === state.activeCandidateRunId
    );
    if (candidateIdx !== -1) {
      const cand = state.runs[candidateIdx];
      cand.budgetCapUsd = state.budgetCapUsd;
      cand.baselineRunId = state.baselineRunId;
      cand.releaseGateReport = evaluateReleaseGates(
        cand.results,
        baselineRun,
        state.budgetCapUsd
      );
      state.runs[candidateIdx] = cand;
    }

    saveHarnessState(state);
    res.json({ state });
  });

  app.post('/api/eval/run', async (req, res) => {
    try {
      const state = loadHarnessState();
      const {
        policyId,
        customInstruction,
        label,
        suiteFilter,
        budgetCapUsd,
      } = req.body as {
        policyId?: string;
        customInstruction?: string;
        label?: string;
        suiteFilter?: 'all' | 'core' | 'regression' | 'adversarial';
        budgetCapUsd?: number;
      };

      const policy = state.policies.find((p) => p.id === policyId);
      const systemInstruction =
        customInstruction?.trim() ||
        policy?.systemInstruction ||
        state.policies[0].systemInstruction;
      const policyName =
        policy?.name || (customInstruction ? 'Custom System Prompt' : state.policies[0].name);

      const effectiveBudget =
        typeof budgetCapUsd === 'number' && budgetCapUsd > 0
          ? budgetCapUsd
          : state.budgetCapUsd;
      state.budgetCapUsd = effectiveBudget;

      const selectedCases =
        suiteFilter && suiteFilter !== 'all'
          ? state.cases.filter((c) => c.suite === suiteFilter)
          : state.cases;

      if (selectedCases.length === 0) {
        res.status(400).json({ error: 'No cases match the selected suite filter.' });
        return;
      }

      const baselineRun =
        state.runs.find((r) => r.runId === state.baselineRunId) ?? null;

      const newRun = await runEvaluationSuite({
        cases: selectedCases,
        policyId: policyId || 'custom',
        policyName,
        systemInstruction,
        label: label?.trim() || `${policyName} (${new Date().toLocaleTimeString()})`,
        baselineRun,
        budgetCapUsd: effectiveBudget,
      });

      state.runs.unshift(newRun);
      state.activeCandidateRunId = newRun.runId;
      saveHarnessState(state);

      res.json({ run: newRun, state });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Evaluation run failed.';
      res.status(500).json({ error: message });
    }
  });

  app.post('/api/eval/run-single', async (req, res) => {
    try {
      const state = loadHarnessState();
      const { caseId, policyId, customInstruction } = req.body as {
        caseId: string;
        policyId?: string;
        customInstruction?: string;
      };

      const evalCase = state.cases.find((c) => c.id === caseId);
      if (!evalCase) {
        res.status(404).json({ error: `Case ${caseId} not found.` });
        return;
      }

      const policy = state.policies.find((p) => p.id === policyId);
      const systemInstruction =
        customInstruction?.trim() ||
        policy?.systemInstruction ||
        state.policies[0].systemInstruction;

      const result = await executeSingleCase(evalCase, systemInstruction);
      res.json({ result });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Single case run failed.';
      res.status(500).json({ error: message });
    }
  });

  app.put('/api/calibration/:id', (req, res) => {
    const state = loadHarnessState();
    const idx = state.calibrationSamples.findIndex((s) => s.id === req.params.id);
    if (idx === -1) {
      res.status(404).json({ error: `Calibration sample ${req.params.id} not found.` });
      return;
    }

    const { humanLabel, labeledBy } = req.body as {
      humanLabel: boolean | null;
      labeledBy?: string;
    };

    state.calibrationSamples[idx] = {
      ...state.calibrationSamples[idx],
      humanLabel,
      labeledBy: humanLabel === null ? 'Unlabeled' : labeledBy || 'Engineer',
      labeledAt: humanLabel === null ? null : new Date().toISOString(),
    };

    saveHarnessState(state);
    const calibrationMetrics = computeCalibrationMetrics(state.calibrationSamples);
    res.json({ state, calibrationMetrics });
  });

  app.post('/api/calibration/judge', async (_req, res) => {
    try {
      const state = loadHarnessState();
      const updatedSamples = await runLiveCalibrationJudge(state.calibrationSamples);
      state.calibrationSamples = updatedSamples;
      saveHarnessState(state);
      const calibrationMetrics = computeCalibrationMetrics(state.calibrationSamples);
      res.json({ state, calibrationMetrics });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Calibration judge run failed.';
      res.status(500).json({ error: message });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      const indexHtml = path.join(distPath, 'index.html');
      if (fs.existsSync(indexHtml)) {
        res.sendFile(indexHtml);
      } else {
        res.status(404).send('Build output not found.');
      }
    });
  }

  const port = Number(process.env.PORT || 3000);
  app.listen(port, '0.0.0.0', () => {
    console.log(`VerdictGate server listening on http://0.0.0.0:${port}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
