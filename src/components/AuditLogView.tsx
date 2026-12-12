import { Download, Search, ShieldAlert, ShieldCheck } from 'lucide-react';
import { Fragment, useState } from 'react';
import type { AuditLogEntry } from '../abac/types';

interface AuditLogViewProps {
  auditLogs: AuditLogEntry[];
}

export function AuditLogView({ auditLogs }: AuditLogViewProps) {
  const [decisionFilter, setDecisionFilter] = useState<'ALL' | 'ALLOW' | 'DENY'>('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedAuditId, setSelectedAuditId] = useState<string | null>(null);

  const filteredLogs = auditLogs.filter((entry) => {
    if (decisionFilter !== 'ALL' && entry.decision !== decisionFilter) {
      return false;
    }
    if (!searchQuery.trim()) return true;
    const q = searchQuery.toLowerCase();
    return (
      entry.id.toLowerCase().includes(q) ||
      entry.subjectName.toLowerCase().includes(q) ||
      entry.subjectTenant.toLowerCase().includes(q) ||
      entry.resourceName.toLowerCase().includes(q) ||
      entry.reason.toLowerCase().includes(q)
    );
  });

  const handleExportJson = () => {
    const blob = new Blob([JSON.stringify(filteredLogs, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `strataguard-audit-log-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      <section className="rounded-lg border border-slate-200 bg-white p-5">
        <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div>
            <h1 className="font-display text-lg font-semibold text-slate-950">
              Access Decision Audit Log
            </h1>
            <p className="mt-1 text-sm text-slate-600">
              Immutable decision telemetry capturing subject attributes, environment posture, obligations applied, and returned row counts for compliance review.
            </p>
          </div>
          <button
            type="button"
            onClick={handleExportJson}
            className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0"
          >
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            Export Audit JSON
          </button>
        </div>

        <div className="mt-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between border-t border-slate-100 pt-4">
          <div className="flex items-center gap-1 rounded-md bg-slate-100 p-1 self-start">
            {(['ALL', 'ALLOW', 'DENY'] as const).map((filter) => (
              <button
                key={filter}
                type="button"
                onClick={() => setDecisionFilter(filter)}
                className={`px-3 py-1.5 text-xs font-medium rounded transition-colors ${
                  decisionFilter === filter
                    ? 'bg-white text-slate-950 shadow-xs'
                    : 'text-slate-600 hover:text-slate-950'
                }`}
              >
                {filter === 'ALL'
                  ? `All Decisions (${auditLogs.length})`
                  : `${filter} (${auditLogs.filter((l) => l.decision === filter).length})`}
              </button>
            ))}
          </div>

          <div className="relative w-full sm:w-72">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400"
              aria-hidden="true"
            />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Filter by persona, table, or reason..."
              className="w-full rounded-md border border-slate-200 bg-white py-1.5 pl-9 pr-3 text-xs text-slate-900 focus:border-blue-700 focus:outline-none"
            />
          </div>
        </div>
      </section>

      <section className="rounded-lg border border-slate-200 bg-white overflow-hidden">
        {filteredLogs.length === 0 ? (
          <div className="p-10 text-center text-sm text-slate-500">
            No audit events match the current filter.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-slate-600">
                  <th className="px-4 py-2.5 font-medium whitespace-nowrap">Timestamp (UTC)</th>
                  <th className="px-4 py-2.5 font-medium whitespace-nowrap">Audit ID</th>
                  <th className="px-4 py-2.5 font-medium whitespace-nowrap">Subject</th>
                  <th className="px-4 py-2.5 font-medium whitespace-nowrap">Resource & Action</th>
                  <th className="px-4 py-2.5 font-medium whitespace-nowrap">Environment</th>
                  <th className="px-4 py-2.5 font-medium whitespace-nowrap">Decision</th>
                  <th className="px-4 py-2.5 font-medium text-right whitespace-nowrap">Rows</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredLogs.map((entry) => {
                  const isExpanded = selectedAuditId === entry.id;
                  const isAllow = entry.decision === 'ALLOW';
                  return (
                    <Fragment key={entry.id}>
                      <tr
                        onClick={() =>
                          setSelectedAuditId(isExpanded ? null : entry.id)
                        }
                        className="cursor-pointer hover:bg-slate-50/90 transition-colors"
                      >
                        <td className="px-4 py-3 font-mono text-[11px] text-slate-600 tabular-nums whitespace-nowrap">
                          {entry.timestamp.replace('T', ' ').slice(0, 19)}
                        </td>
                        <td className="px-4 py-3 font-mono text-[11px] font-medium text-slate-900 whitespace-nowrap">
                          {entry.id}
                        </td>
                        <td className="px-4 py-3 whitespace-nowrap">
                          <div className="font-medium text-slate-900">
                            {entry.subjectName}
                          </div>
                          <div className="font-mono text-[11px] text-slate-500">
                            {entry.subjectTenant} · L{entry.subjectClearance}
                          </div>
                        </td>
                        <td className="px-4 py-3 whitespace-nowrap">
                          <div className="font-mono text-slate-900">
                            {entry.resourceName}
                          </div>
                          <div className="font-mono text-[11px] text-slate-500">
                            {entry.action} · {entry.resourceClassification}
                          </div>
                        </td>
                        <td className="px-4 py-3 font-mono text-[11px] text-slate-600 whitespace-nowrap">
                          {entry.environment.networkZone} · {entry.environment.deviceTrust}
                        </td>
                        <td className="px-4 py-3 whitespace-nowrap">
                          <span
                            className={`inline-flex items-center gap-1 font-mono font-semibold ${
                              isAllow ? 'text-emerald-700' : 'text-red-700'
                            }`}
                          >
                            {isAllow ? (
                              <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                            ) : (
                              <ShieldAlert className="h-3.5 w-3.5" aria-hidden="true" />
                            )}
                            {entry.decision}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-right font-mono tabular-nums text-slate-700 whitespace-nowrap">
                          {entry.rowsReturned}
                        </td>
                      </tr>

                      {isExpanded && (
                        <tr key={`${entry.id}-detail`} className="bg-slate-50/80">
                          <td colSpan={7} className="px-5 py-4 border-t border-slate-100">
                            <div className="text-xs text-slate-700 mb-2">
                              <span className="font-semibold text-slate-900">Reason: </span>
                              {entry.reason}
                            </div>
                            <pre className="overflow-x-auto rounded-md border border-slate-200 bg-white p-3 font-mono text-[11px] text-slate-800">
                              {JSON.stringify(entry, null, 2)}
                            </pre>
                          </td>
                        </tr>
                      )}
                    </Fragment>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
