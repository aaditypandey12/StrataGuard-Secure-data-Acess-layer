import {
  ChevronDown,
  ChevronRight,
  Database,
  EyeOff,
  Lock,
  ShieldAlert,
  ShieldCheck,
} from 'lucide-react';
import { useState } from 'react';
import type {
  ActionType,
  EnforcementResult,
  ResourceAttributes,
} from '../abac/types';

interface SimulatorViewProps {
  resources: ResourceAttributes[];
  selectedResourceId: string;
  onSelectResource: (id: string) => void;
  selectedAction: ActionType;
  onSelectAction: (action: ActionType) => void;
  enforcement: EnforcementResult | null;
  httpStatus: number | null;
  isLoading: boolean;
  onExecuteQuery: () => void;
}

const ACTIONS: Array<{ value: ActionType; label: string }> = [
  { value: 'read', label: 'Read Rows' },
  { value: 'query_aggregate', label: 'Query Aggregate' },
  { value: 'export', label: 'Export Dataset' },
  { value: 'modify_schema', label: 'Modify Schema' },
];

function formatCellValue(val: string | number | undefined, key: string): string {
  if (val === undefined || val === null) return '—';
  if (typeof val === 'number') {
    if (key.includes('mrr') || key.includes('arr') || key.includes('usd')) {
      return `$${val.toLocaleString('en-US')}`;
    }
    return val.toLocaleString('en-US');
  }
  return String(val);
}

export function SimulatorView({
  resources,
  selectedResourceId,
  onSelectResource,
  selectedAction,
  onSelectAction,
  enforcement,
  httpStatus,
  isLoading,
  onExecuteQuery,
}: SimulatorViewProps) {
  const [expandedPolicies, setExpandedPolicies] = useState<Record<string, boolean>>({});
  const [traceFilter, setTraceFilter] = useState<'all' | 'matched'>('all');

  const activeResource =
    resources.find((r) => r.id === selectedResourceId) ?? resources[0];

  const togglePolicyTrace = (policyId: string) => {
    setExpandedPolicies((prev) => ({
      ...prev,
      [policyId]: !prev[policyId],
    }));
  };

  const decision = enforcement?.decision;
  const isAllow = decision?.decision === 'ALLOW';

  const visibleTraces =
    decision?.traces.filter((t) =>
      traceFilter === 'matched' ? t.matched : true
    ) ?? [];

  const columns =
    enforcement && enforcement.data.length > 0
      ? Object.keys(enforcement.data[0])
      : activeResource?.columns.map((c) => c.key) ?? [];

  return (
    <div className="space-y-6">
      {/* Resource & Action Selector */}
      <section className="rounded-lg border border-slate-200 bg-white p-5">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <h1 className="font-display text-lg font-semibold text-slate-950">
              Multi-Tenant Data Access Simulator
            </h1>
            <p className="mt-1 text-sm text-slate-600">
              Select a target analytics table and operation to evaluate against live ABAC policies and inspect enforced rows.
            </p>
          </div>
          <button
            type="button"
            onClick={onExecuteQuery}
            disabled={isLoading}
            className="inline-flex items-center justify-center gap-2 rounded-md bg-slate-900 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-slate-800 disabled:opacity-60 whitespace-nowrap shrink-0"
          >
            <Database className="h-3.5 w-3.5" aria-hidden="true" />
            {isLoading ? 'Evaluating Request...' : 'Execute Enforced Query'}
          </button>
        </div>

        {/* 4 Dataset Cards */}
        <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {resources.map((res) => {
            const active = res.id === selectedResourceId;
            return (
              <button
                key={res.id}
                type="button"
                onClick={() => onSelectResource(res.id)}
                className={`rounded-md border p-3.5 text-left transition-colors ${
                  active
                    ? 'border-blue-700 bg-blue-50/40'
                    : 'border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50'
                }`}
              >
                <div className="font-mono text-xs font-semibold text-slate-900 truncate">
                  {res.tableName}
                </div>
                <div className="mt-1 text-xs text-slate-500">
                  {res.domain} · {res.classification}
                </div>
                <div className="mt-2 font-mono text-[11px] text-slate-600">
                  {res.region} · {res.containsPII ? 'Contains PII' : 'No PII'}
                </div>
              </button>
            );
          })}
        </div>

        {/* Action Segmented Bar */}
        <div className="mt-5 flex flex-wrap items-center justify-between gap-4 border-t border-slate-100 pt-4">
          <div className="flex flex-wrap items-center gap-3">
            <span className="text-xs font-medium text-slate-600">
              Requested Action
            </span>
            <div className="flex flex-wrap items-center gap-1 rounded-md bg-slate-100 p-1">
              {ACTIONS.map((act) => (
                <button
                  key={act.value}
                  type="button"
                  onClick={() => onSelectAction(act.value)}
                  className={`px-3 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 ${
                    selectedAction === act.value
                      ? 'bg-white text-slate-950 shadow-xs'
                      : 'text-slate-600 hover:text-slate-950'
                  }`}
                >
                  {act.label}
                </button>
              ))}
            </div>
          </div>

          {activeResource && (
            <div className="text-xs text-slate-500 font-mono">
              Target: {activeResource.tableName} ({activeResource.classification})
            </div>
          )}
        </div>
      </section>

      {/* Policy Decision Point (PDP) Outcome Summary */}
      {decision && enforcement && (
        <section
          className={`rounded-lg border p-5 ${
            isAllow
              ? 'border-emerald-200 bg-emerald-50/40'
              : 'border-red-200 bg-red-50/40'
          }`}
        >
          <div className="flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
            <div className="flex items-start gap-3.5">
              <div
                className={`mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-md border ${
                  isAllow
                    ? 'border-emerald-200 bg-white text-emerald-700'
                    : 'border-red-200 bg-white text-red-700'
                }`}
              >
                {isAllow ? (
                  <ShieldCheck className="h-5 w-5" aria-hidden="true" />
                ) : (
                  <ShieldAlert className="h-5 w-5" aria-hidden="true" />
                )}
              </div>
              <div>
                <div className="flex flex-wrap items-center gap-2.5">
                  <span
                    className={`font-mono text-sm font-semibold ${
                      isAllow ? 'text-emerald-800' : 'text-red-800'
                    }`}
                  >
                    DECISION: {decision.decision}
                  </span>
                  <span className="text-slate-300" aria-hidden="true">
                    ·
                  </span>
                  <span className="font-mono text-xs text-slate-700 tabular-nums">
                    HTTP {httpStatus ?? (isAllow ? 200 : 403)}
                  </span>
                  <span className="text-slate-300" aria-hidden="true">
                    ·
                  </span>
                  <span className="font-mono text-xs text-slate-600 tabular-nums">
                    {decision.evaluationLatencyMs.toFixed(2)} ms
                  </span>
                  <span className="text-slate-300" aria-hidden="true">
                    ·
                  </span>
                  <span className="font-mono text-xs text-slate-600">
                    {enforcement.auditId}
                  </span>
                </div>
                <p className="mt-1.5 text-sm text-slate-800">{decision.reason}</p>
                <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-600">
                  <span>Algorithm: {decision.combiningAlgorithm}</span>
                  <span aria-hidden="true">·</span>
                  <span className="tabular-nums">
                    Rows Returned: {enforcement.returnedRows} of {enforcement.totalTableRows}
                  </span>
                  {enforcement.filteredOutRows > 0 && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="tabular-nums">
                        Tenant-Filtered Out: {enforcement.filteredOutRows}
                      </span>
                    </>
                  )}
                  {enforcement.maskedColumns.length > 0 && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="inline-flex items-center gap-1 font-medium text-amber-800">
                        <EyeOff className="h-3.5 w-3.5" aria-hidden="true" />
                        Masked Columns: {enforcement.maskedColumns.join(', ')}
                      </span>
                    </>
                  )}
                </div>
              </div>
            </div>
          </div>
        </section>
      )}

      {/* Split Results: Enforced Data Table + Policy Evaluation Trace */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        {/* Enforced Data Preview (7 cols) */}
        <section className="xl:col-span-7 rounded-lg border border-slate-200 bg-white overflow-hidden">
          <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5">
            <div>
              <h2 className="font-display text-sm font-semibold text-slate-900">
                Enforced Query Result
              </h2>
              <p className="text-xs text-slate-500">
                Data returned by the Policy Enforcement Point after row and column filtering
              </p>
            </div>
            {enforcement && (
              <span className="font-mono text-xs text-slate-600 tabular-nums">
                {enforcement.returnedRows} {enforcement.returnedRows === 1 ? 'row' : 'rows'}
              </span>
            )}
          </div>

          {!enforcement ? (
            <div className="p-8 text-center text-sm text-slate-500">
              Select attributes and execute a query to inspect enforced data.
            </div>
          ) : !isAllow ? (
            <div className="p-10 text-center">
              <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-md border border-red-200 bg-red-50 text-red-700">
                <Lock className="h-5 w-5" aria-hidden="true" />
              </div>
              <h3 className="mt-3 font-display text-sm font-semibold text-slate-900">
                Access Denied by Policy Enforcement Point
              </h3>
              <p className="mx-auto mt-1.5 max-w-md text-xs text-slate-600 leading-relaxed">
                Zero records were released from <span className="font-mono">{activeResource?.tableName}</span>. Review the Policy Evaluation Trace on the right to see which attributes triggered the denial.
              </p>
            </div>
          ) : enforcement.data.length === 0 ? (
            <div className="p-10 text-center text-sm text-slate-500">
              Access was permitted, but tenant row-scoping matched 0 records for this table.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-slate-600">
                    {columns.map((colKey) => {
                      const isMasked = enforcement.maskedColumns.includes(colKey);
                      return (
                        <th
                          key={colKey}
                          className="px-4 py-2.5 font-mono font-medium whitespace-nowrap"
                        >
                          {colKey}
                          {isMasked && (
                            <span className="ml-1.5 text-[10px] font-sans font-semibold text-amber-700">
                              (masked)
                            </span>
                          )}
                        </th>
                      );
                    })}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {enforcement.data.map((row, idx) => (
                    <tr key={idx} className="hover:bg-slate-50/80 transition-colors">
                      {columns.map((colKey) => {
                        const val = row[colKey];
                        const isNum = typeof val === 'number';
                        const isMasked = enforcement.maskedColumns.includes(colKey);
                        return (
                          <td
                            key={colKey}
                            className={`px-4 py-2.5 font-mono whitespace-nowrap ${
                              isNum ? 'tabular-nums text-slate-900' : 'text-slate-700'
                            } ${isMasked ? 'text-amber-800 bg-amber-50/30' : ''}`}
                          >
                            {formatCellValue(val, colKey)}
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        {/* Policy Decision Trace Inspector (5 cols) */}
        <section className="xl:col-span-5 rounded-lg border border-slate-200 bg-white overflow-hidden">
          <div className="flex items-center justify-between gap-3 border-b border-slate-200 px-5 py-3.5">
            <div>
              <h2 className="font-display text-sm font-semibold text-slate-900">
                PDP Evaluation Trace
              </h2>
              <p className="text-xs text-slate-500">
                Rule-by-rule attribute evaluation in priority order
              </p>
            </div>
            <div className="flex items-center gap-1 rounded-md bg-slate-100 p-1">
              <button
                type="button"
                onClick={() => setTraceFilter('all')}
                className={`px-2.5 py-1 text-[11px] font-medium rounded transition-colors ${
                  traceFilter === 'all'
                    ? 'bg-white text-slate-950 shadow-xs'
                    : 'text-slate-600 hover:text-slate-950'
                }`}
              >
                All Rules
              </button>
              <button
                type="button"
                onClick={() => setTraceFilter('matched')}
                className={`px-2.5 py-1 text-[11px] font-medium rounded transition-colors ${
                  traceFilter === 'matched'
                    ? 'bg-white text-slate-950 shadow-xs'
                    : 'text-slate-600 hover:text-slate-950'
                }`}
              >
                Matched Only
              </button>
            </div>
          </div>

          <div className="divide-y divide-slate-100 max-h-[540px] overflow-y-auto">
            {visibleTraces.length === 0 ? (
              <div className="p-6 text-center text-xs text-slate-500">
                No policies matched all conditions (Implicit Default Deny applies).
              </div>
            ) : (
              visibleTraces.map((trace) => {
                const isExpanded =
                  expandedPolicies[trace.policyId] ?? trace.matched;
                return (
                  <div key={trace.policyId} className="px-4 py-3">
                    <button
                      type="button"
                      onClick={() => togglePolicyTrace(trace.policyId)}
                      className="flex w-full items-start justify-between gap-3 text-left"
                    >
                      <div className="flex items-start gap-2 min-w-0">
                        {isExpanded ? (
                          <ChevronDown className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-400" />
                        ) : (
                          <ChevronRight className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-400" />
                        )}
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-mono text-xs font-semibold text-slate-900">
                              {trace.policyId}
                            </span>
                            <span
                              className={`font-mono text-[11px] font-semibold ${
                                trace.effect === 'DENY'
                                  ? 'text-red-700'
                                  : 'text-emerald-700'
                              }`}
                            >
                              {trace.effect}
                            </span>
                            <span className="text-[11px] text-slate-400 font-mono tabular-nums">
                              P{trace.priority}
                            </span>
                          </div>
                          <div className="mt-0.5 text-xs text-slate-600 truncate">
                            {trace.policyName}
                          </div>
                        </div>
                      </div>

                      <span
                        className={`shrink-0 font-mono text-[11px] font-semibold ${
                          !trace.enabled
                            ? 'text-slate-400'
                            : trace.matched
                            ? trace.effect === 'DENY'
                              ? 'text-red-700'
                              : 'text-emerald-700'
                            : 'text-slate-400'
                        }`}
                      >
                        {!trace.enabled
                          ? 'DISABLED'
                          : trace.matched
                          ? 'MATCHED'
                          : 'SKIPPED'}
                      </span>
                    </button>

                    {isExpanded && trace.conditionTraces.length > 0 && (
                      <div className="mt-2.5 ml-5 space-y-1.5 border-t border-slate-100 pt-2.5">
                        {trace.conditionTraces.map((cond, i) => (
                          <div
                            key={i}
                            className="flex items-start justify-between gap-2 text-[11px]"
                          >
                            <div className="min-w-0">
                              <div className="text-slate-700">{cond.label}</div>
                              <div className="font-mono text-slate-500">
                                {cond.attribute}: actual={cond.actual} · expected={cond.expected}
                              </div>
                            </div>
                            <span
                              className={`shrink-0 font-mono font-semibold ${
                                cond.passed ? 'text-emerald-700' : 'text-slate-400'
                              }`}
                            >
                              {cond.passed ? 'TRUE' : 'FALSE'}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
