import { ArrowUpRight, CheckCircle2, Play, XCircle } from 'lucide-react';
import type { ScenarioTestCase, ScenarioTestResult } from '../abac/types';

interface ScenarioSuiteViewProps {
  scenarios: ScenarioTestCase[];
  results: ScenarioTestResult[];
  isRunning: boolean;
  onRunSuite: () => void;
  onLoadScenarioInSimulator: (scenario: ScenarioTestCase) => void;
}

export function ScenarioSuiteView({
  scenarios,
  results,
  isRunning,
  onRunSuite,
  onLoadScenarioInSimulator,
}: ScenarioSuiteViewProps) {
  const resultMap = new Map(results.map((r) => [r.testCase.id, r]));
  const passedCount = results.filter((r) => r.passed).length;

  return (
    <div className="space-y-6">
      <section className="rounded-lg border border-slate-200 bg-white p-5">
        <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div>
            <h1 className="font-display text-lg font-semibold text-slate-950">
              Scenario Verification Suite
            </h1>
            <p className="mt-1 text-sm text-slate-600">
              Realistic multi-tenant test matrix verifying identity, clearance, MFA, residency, business hours, and exfiltration controls against the live PDP.
            </p>
          </div>
          <button
            type="button"
            onClick={onRunSuite}
            disabled={isRunning}
            className="inline-flex items-center gap-2 rounded-md bg-blue-700 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-800 disabled:opacity-60 transition-colors whitespace-nowrap shrink-0"
          >
            <Play className="h-3.5 w-3.5" aria-hidden="true" />
            {isRunning ? 'Executing Tests...' : 'Run All 8 Scenarios'}
          </button>
        </div>

        {results.length > 0 && (
          <div className="mt-5 flex flex-wrap items-center gap-6 border-t border-slate-100 pt-4 text-xs">
            <div className="font-semibold text-slate-900 tabular-nums">
              Passed: {passedCount} / {results.length}
            </div>
            <span className="text-slate-300" aria-hidden="true">
              ·
            </span>
            <div className="text-slate-600 tabular-nums">
              Allow Expectations: {results.filter((r) => r.testCase.expectedDecision === 'ALLOW').length}
            </div>
            <span className="text-slate-300" aria-hidden="true">
              ·
            </span>
            <div className="text-slate-600 tabular-nums">
              Deny Expectations: {results.filter((r) => r.testCase.expectedDecision === 'DENY').length}
            </div>
          </div>
        )}
      </section>

      <div className="divide-y divide-slate-200 rounded-lg border border-slate-200 bg-white">
        {scenarios.map((scn) => {
          const res = resultMap.get(scn.id);
          return (
            <div
              key={scn.id}
              className="flex flex-col gap-4 p-5 lg:flex-row lg:items-center lg:justify-between"
            >
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <span className="font-mono font-semibold text-slate-900">
                    {scn.id}
                  </span>
                  <span className="text-slate-300" aria-hidden="true">
                    ·
                  </span>
                  <span className="text-slate-600">{scn.category}</span>
                  <span className="text-slate-300" aria-hidden="true">
                    ·
                  </span>
                  <span
                    className={`font-mono font-semibold ${
                      scn.expectedDecision === 'ALLOW'
                        ? 'text-emerald-700'
                        : 'text-red-700'
                    }`}
                  >
                    Expected: {scn.expectedDecision}
                  </span>
                </div>

                <h3 className="mt-1 font-display text-sm font-semibold text-slate-950">
                  {scn.title}
                </h3>
                <div className="mt-1.5 font-mono text-[11px] text-slate-600">
                  persona={scn.personaId} · table={scn.resourceId} · action={scn.action} · net={scn.environment.networkZone} · hour={String(scn.environment.hourUtc).padStart(2, '0')}:00 UTC
                </div>
                <p className="mt-1 text-xs text-slate-500">
                  {res ? res.actualReason : scn.expectedObligationSummary}
                </p>
              </div>

              <div className="flex items-center gap-4 shrink-0">
                {res && (
                  <div className="text-right">
                    <div
                      className={`inline-flex items-center gap-1.5 font-mono text-xs font-semibold ${
                        res.passed ? 'text-emerald-700' : 'text-red-700'
                      }`}
                    >
                      {res.passed ? (
                        <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                      ) : (
                        <XCircle className="h-4 w-4" aria-hidden="true" />
                      )}
                      {res.passed ? 'PASS' : 'FAIL'} ({res.actualDecision})
                    </div>
                    <div className="mt-0.5 font-mono text-[11px] text-slate-500 tabular-nums">
                      {res.returnedRows} rows · {res.evaluationLatencyMs.toFixed(2)} ms
                    </div>
                  </div>
                )}

                <button
                  type="button"
                  onClick={() => onLoadScenarioInSimulator(scn)}
                  className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0"
                >
                  Inspect in Simulator
                  <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
