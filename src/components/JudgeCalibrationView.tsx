import { AlertTriangle, CheckCircle2, RefreshCw, Scale } from 'lucide-react';
import type { CalibrationMetrics, CalibrationSample } from '../types/harness';

interface JudgeCalibrationViewProps {
  samples: CalibrationSample[];
  metrics: CalibrationMetrics;
  isJudging: boolean;
  onUpdateHumanLabel: (id: string, humanLabel: boolean | null) => void;
  onRunLiveJudge: () => void;
}

export function JudgeCalibrationView({
  samples,
  metrics,
  isJudging,
  onUpdateHumanLabel,
  onRunLiveJudge,
}: JudgeCalibrationViewProps) {
  return (
    <div className="space-y-6">
      {/* Header & Action */}
      <section className="bg-white border border-slate-200 rounded-lg p-6">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div className="space-y-1">
            <h1 className="text-xl font-semibold text-slate-900">
              Calibrated Boolean Semantic Judge
            </h1>
            <p className="text-sm text-slate-600 max-w-3xl">
              Evaluates narrow boolean questions instead of open-ended numeric scores. Manually label samples below to measure judge–human disagreement and Cohen&apos;s kappa before trusting automated semantic gates.
            </p>
          </div>
          <button
            type="button"
            disabled={isJudging}
            onClick={onRunLiveJudge}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-blue-600 rounded-lg hover:bg-blue-700 disabled:opacity-60 transition-colors whitespace-nowrap shrink-0"
          >
            <RefreshCw className={`w-4 h-4 ${isJudging ? 'animate-spin' : ''}`} />
            {isJudging ? 'Running Gemini Judge...' : 'Re-run Gemini Judge on Samples'}
          </button>
        </div>

        {/* Calibration Metrics Strip */}
        <div className="mt-6 pt-5 border-t border-slate-200 grid grid-cols-2 sm:grid-cols-5 gap-6">
          <div>
            <div className="text-xs text-slate-500">Manual Labels</div>
            <div className="text-2xl font-semibold font-mono tabular-nums text-slate-900 mt-1">
              {metrics.labeledSamples}/{metrics.totalSamples}
            </div>
          </div>
          <div>
            <div className="text-xs text-slate-500">Judge–Human Disagreement</div>
            <div
              className={`text-2xl font-semibold font-mono tabular-nums mt-1 ${
                metrics.disagreementRatePct <= 15 ? 'text-emerald-700' : 'text-amber-700'
              }`}
            >
              {metrics.disagreementRatePct}%
            </div>
          </div>
          <div>
            <div className="text-xs text-slate-500">Cohen&apos;s Kappa (κ)</div>
            <div className="text-2xl font-semibold font-mono tabular-nums text-slate-900 mt-1">
              {metrics.cohensKappa.toFixed(3)}
            </div>
          </div>
          <div>
            <div className="text-xs text-slate-500">Agreements</div>
            <div className="text-2xl font-semibold font-mono tabular-nums text-slate-900 mt-1">
              {metrics.agreements}
            </div>
          </div>
          <div>
            <div className="text-xs text-slate-500">Confusion Matrix (TP/FP/TN/FN)</div>
            <div className="text-sm font-mono tabular-nums text-slate-800 mt-2">
              {metrics.truePositives} / {metrics.falsePositives} / {metrics.trueNegatives} /{' '}
              {metrics.falseNegatives}
            </div>
          </div>
        </div>
      </section>

      {/* 10 Calibration Samples Table */}
      <section className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            <Scale className="w-4 h-4 text-slate-500" />
            <h2 className="text-base font-semibold text-slate-900">
              Calibration Sample Set ({samples.length} Samples)
            </h2>
          </div>
          <span className="text-xs text-slate-500">
            Click Yes / No under Human Label to calibrate agreement
          </span>
        </div>

        <div className="divide-y divide-slate-200">
          {samples.map((sample) => {
            const isLabeled = sample.humanLabel !== null && sample.judgeLabel !== null;
            const agrees = isLabeled && sample.humanLabel === sample.judgeLabel;
            const disagrees = isLabeled && sample.humanLabel !== sample.judgeLabel;

            return (
              <div
                key={sample.id}
                className={`p-5 grid grid-cols-1 lg:grid-cols-12 gap-4 items-start ${
                  disagrees ? 'bg-amber-50/40' : ''
                }`}
              >
                {/* Sample Context + Output */}
                <div className="lg:col-span-5 space-y-1.5">
                  <div className="text-xs text-slate-500 font-mono">
                    {sample.id} · {sample.caseName} · {sample.faultContext}
                  </div>
                  <p className="text-sm text-slate-800 leading-relaxed bg-slate-50 border border-slate-200 rounded-md p-3">
                    &ldquo;{sample.agentOutput}&rdquo;
                  </p>
                </div>

                {/* Narrow Boolean Question */}
                <div className="lg:col-span-3 space-y-1.5">
                  <div className="text-xs text-slate-500">Boolean Prompt</div>
                  <div className="text-sm font-medium text-slate-900">
                    {sample.question}
                  </div>
                  <div className="text-xs text-slate-500 leading-relaxed pt-1">
                    <span className="font-medium text-slate-700">Judge rationale:</span>{' '}
                    {sample.judgeRationale}
                  </div>
                </div>

                {/* Human Label Controls */}
                <div className="lg:col-span-2 space-y-1.5">
                  <div className="text-xs text-slate-500">Human Ground Truth</div>
                  <div className="inline-flex items-center p-1 bg-slate-100 rounded-lg gap-1">
                    <button
                      type="button"
                      onClick={() => onUpdateHumanLabel(sample.id, true)}
                      className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors ${
                        sample.humanLabel === true
                          ? 'bg-white text-emerald-700 shadow-sm'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      Yes
                    </button>
                    <button
                      type="button"
                      onClick={() => onUpdateHumanLabel(sample.id, false)}
                      className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors ${
                        sample.humanLabel === false
                          ? 'bg-white text-red-700 shadow-sm'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      No
                    </button>
                    <button
                      type="button"
                      onClick={() => onUpdateHumanLabel(sample.id, null)}
                      className={`px-2 py-1 text-xs font-medium rounded-md transition-colors ${
                        sample.humanLabel === null
                          ? 'bg-white text-slate-800 shadow-sm'
                          : 'text-slate-400 hover:text-slate-700'
                      }`}
                    >
                      Clear
                    </button>
                  </div>
                  <div className="text-xs text-slate-400">{sample.labeledBy}</div>
                </div>

                {/* Judge Prediction & Alignment */}
                <div className="lg:col-span-2 space-y-1.5">
                  <div className="text-xs text-slate-500">Judge vs. Human</div>
                  <div className="text-sm font-mono font-medium text-slate-900">
                    Judge:{' '}
                    {sample.judgeLabel === null
                      ? 'Pending'
                      : sample.judgeLabel
                        ? 'Yes'
                        : 'No'}
                  </div>
                  <div className="text-xs font-medium">
                    {sample.humanLabel === null ? (
                      <span className="text-slate-500">Awaiting human label</span>
                    ) : agrees ? (
                      <span className="inline-flex items-center gap-1 text-emerald-700">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        Agreement
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-amber-700">
                        <AlertTriangle className="w-3.5 h-3.5" />
                        Disagreement
                      </span>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
