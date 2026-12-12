import { evaluateAccessRequest } from './pdp';
import type {
  AbacPolicy,
  AccessRequest,
  EnforcementResult,
  SampleRow,
} from './types';

function maskValue(columnKey: string, rawValue: string | number): string {
  const str = String(rawValue);
  if (columnKey.includes('email')) {
    const [local, domain] = str.split('@');
    if (!domain) return '***@***';
    const prefix = local.slice(0, 2);
    return `${prefix}***@${domain}`;
  }
  if (columnKey.includes('ip')) {
    const parts = str.split('.');
    if (parts.length === 4) {
      return `${parts[0]}.${parts[1]}.***.***`;
    }
    return '***.***.***';
  }
  if (columnKey.includes('tax')) {
    return str.length > 4 ? `***-**-${str.slice(-4)}` : '****';
  }
  if (columnKey.includes('name')) {
    return str
      .split(' ')
      .map((part) => (part.length > 1 ? `${part[0]}***` : '*'))
      .join(' ');
  }
  return '••••••••';
}

function buildAggregateRows(rows: SampleRow[]): SampleRow[] {
  const groups = new Map<string, SampleRow[]>();
  for (const row of rows) {
    const tenant = String(row.tenant_id ?? 'unknown');
    const region = String(row.region ?? 'global');
    const key = `${tenant}::${region}`;
    const list = groups.get(key) ?? [];
    list.push(row);
    groups.set(key, list);
  }

  const aggregated: SampleRow[] = [];
  for (const [key, groupRows] of groups.entries()) {
    const [tenantId, region] = key.split('::');
    const summary: SampleRow = {
      tenant_id: tenantId,
      region,
      record_count: groupRows.length,
    };

    const numericKeys = Object.keys(groupRows[0] ?? {}).filter(
      (k) => typeof groupRows[0][k] === 'number'
    );
    for (const numKey of numericKeys) {
      const sum = groupRows.reduce((acc, r) => acc + Number(r[numKey] ?? 0), 0);
      summary[`sum_${numKey}`] = Number(sum.toFixed(2));
    }
    aggregated.push(summary);
  }
  return aggregated;
}

export function enforceDataAccess(
  request: AccessRequest,
  allRows: SampleRow[],
  policies: AbacPolicy[],
  auditId: string
): EnforcementResult {
  const decision = evaluateAccessRequest(request, policies);
  const totalTableRows = allRows.length;

  if (decision.decision === 'DENY') {
    return {
      decision,
      data: [],
      totalTableRows,
      returnedRows: 0,
      filteredOutRows: totalTableRows,
      maskedColumns: [],
      auditId,
    };
  }

  // 1. Row-level tenant isolation obligation
  let scopedRows = allRows;
  if (
    decision.obligations.scopeRowsToSubjectTenant &&
    request.subject.tenantId !== 'platform'
  ) {
    scopedRows = allRows.filter(
      (row) => String(row.tenant_id) === request.subject.tenantId
    );
  }

  // 2. Enforce action-specific projection
  if (request.action === 'query_aggregate') {
    const aggRows = buildAggregateRows(scopedRows);
    return {
      decision,
      data: aggRows,
      totalTableRows,
      returnedRows: aggRows.length,
      filteredOutRows: Math.max(0, totalTableRows - scopedRows.length),
      maskedColumns: [],
      auditId,
    };
  }

  if (request.action === 'modify_schema') {
    const schemaRows: SampleRow[] = request.resource.columns.map((col) => ({
      column_name: col.key,
      display_label: col.label,
      data_type: col.type,
      pii_tagged: col.pii ? 'YES' : 'NO',
    }));
    return {
      decision,
      data: schemaRows,
      totalTableRows,
      returnedRows: schemaRows.length,
      filteredOutRows: 0,
      maskedColumns: [],
      auditId,
    };
  }

  // 3. Column-level PII masking obligation
  const piiKeys = request.resource.columns
    .filter((c) => c.pii)
    .map((c) => c.key);

  const maskedColumns =
    decision.obligations.maskPiiColumns && piiKeys.length > 0 ? piiKeys : [];

  let finalRows = scopedRows.map((row) => {
    if (maskedColumns.length === 0) {
      return { ...row };
    }
    const copy: SampleRow = { ...row };
    for (const colKey of maskedColumns) {
      if (colKey in copy) {
        copy[colKey] = maskValue(colKey, copy[colKey]);
      }
    }
    return copy;
  });

  if (
    request.action === 'export' &&
    typeof decision.obligations.maxExportRows === 'number'
  ) {
    finalRows = finalRows.slice(0, decision.obligations.maxExportRows);
  }

  return {
    decision,
    data: finalRows,
    totalTableRows,
    returnedRows: finalRows.length,
    filteredOutRows: Math.max(0, totalTableRows - scopedRows.length),
    maskedColumns,
    auditId,
  };
}
