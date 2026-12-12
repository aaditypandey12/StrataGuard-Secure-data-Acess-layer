import 'dotenv/config';
import crypto from 'crypto';
import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { DATA_TABLES, TABLE_ROWS } from './src/abac/data';
import { enforceDataAccess } from './src/abac/pep';
import { USER_PERSONAS } from './src/abac/personas';
import { DEFAULT_POLICIES } from './src/abac/policies';
import { SCENARIO_TESTS } from './src/abac/scenarios';
import type {
  AbacPolicy,
  AccessRequest,
  ActionType,
  AuditLogEntry,
  ClearanceLevel,
  DeviceTrust,
  EnvironmentAttributes,
  NetworkZone,
  PolicyCondition,
  RegionCode,
  ScenarioTestResult,
  SubjectAttributes,
} from './src/abac/types';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const VALID_ACTIONS: ActionType[] = ['read', 'query_aggregate', 'export', 'modify_schema'];
const VALID_ZONES: NetworkZone[] = ['corporate-vpn', 'office-lan', 'public-internet'];
const VALID_TRUST: DeviceTrust[] = ['managed-compliant', 'byod-unverified'];
const VALID_REGIONS: Exclude<RegionCode, 'global'>[] = ['us-east', 'eu-west', 'ap-south'];

let activePolicies: AbacPolicy[] = structuredClone(DEFAULT_POLICIES);
const auditLogs: AuditLogEntry[] = [];

function createAuditEntry(
  request: AccessRequest,
  auditId: string,
  decision: ReturnType<typeof enforceDataAccess>
): AuditLogEntry {
  const obligationsApplied: string[] = [];
  if (decision.decision.decision === 'ALLOW') {
    if (decision.decision.obligations.scopeRowsToSubjectTenant) {
      obligationsApplied.push(`row_filter:tenant=${request.subject.tenantId}`);
    }
    if (decision.maskedColumns.length > 0) {
      obligationsApplied.push(`mask_columns:${decision.maskedColumns.join(',')}`);
    }
    if (request.action === 'query_aggregate') {
      obligationsApplied.push('projection:aggregate_only');
    }
  }

  return {
    id: auditId,
    timestamp: new Date().toISOString(),
    subjectId: request.subject.id,
    subjectName: request.subject.name,
    subjectTenant: request.subject.tenantId,
    subjectDepartment: request.subject.department,
    subjectClearance: request.subject.clearanceLevel,
    resourceId: request.resource.id,
    resourceName: request.resource.tableName,
    resourceClassification: request.resource.classification,
    action: request.action,
    environment: { ...request.environment },
    decision: decision.decision.decision,
    reason: decision.decision.reason,
    matchedPolicies:
      decision.decision.decision === 'DENY'
        ? decision.decision.matchedDenyPolicies
        : decision.decision.matchedAllowPolicies,
    obligationsApplied,
    rowsReturned: decision.returnedRows,
    maskedColumns: decision.maskedColumns,
    evaluationLatencyMs: decision.decision.evaluationLatencyMs,
  };
}

function seedInitialAuditLogs() {
  const baselineRuns: Array<{
    personaId: string;
    resourceId: string;
    action: ActionType;
    env: EnvironmentAttributes;
  }> = [
    {
      personaId: 'maya-lin',
      resourceId: 'tenant_revenue_ledger',
      action: 'read',
      env: { networkZone: 'corporate-vpn', hourUtc: 14, deviceTrust: 'managed-compliant', requestRegion: 'us-east' },
    },
    {
      personaId: 'marcus-vance',
      resourceId: 'product_telemetry_agg',
      action: 'export',
      env: { networkZone: 'corporate-vpn', hourUtc: 15, deviceTrust: 'managed-compliant', requestRegion: 'eu-west' },
    },
    {
      personaId: 'elena-rostova',
      resourceId: 'compliance_audit_vault',
      action: 'read',
      env: { networkZone: 'office-lan', hourUtc: 11, deviceTrust: 'managed-compliant', requestRegion: 'us-east' },
    },
  ];

  for (const run of baselineRuns) {
    const subject = USER_PERSONAS.find((p) => p.id === run.personaId);
    const resource = DATA_TABLES.find((t) => t.id === run.resourceId);
    if (!subject || !resource) continue;
    const req: AccessRequest = {
      subject,
      resource,
      action: run.action,
      environment: run.env,
    };
    const auditId = `AUD-${crypto.randomUUID().slice(0, 8).toUpperCase()}`;
    const result = enforceDataAccess(req, TABLE_ROWS[resource.id] ?? [], activePolicies, auditId);
    auditLogs.unshift(createAuditEntry(req, auditId, result));
  }
}

seedInitialAuditLogs();

function sanitizeEnvironment(raw: unknown): EnvironmentAttributes | null {
  if (!raw || typeof raw !== 'object') return null;
  const candidate = raw as Record<string, unknown>;
  const networkZone = candidate.networkZone as NetworkZone;
  const deviceTrust = candidate.deviceTrust as DeviceTrust;
  const requestRegion = candidate.requestRegion as Exclude<RegionCode, 'global'>;
  const hourUtc = Number(candidate.hourUtc);

  if (!VALID_ZONES.includes(networkZone)) return null;
  if (!VALID_TRUST.includes(deviceTrust)) return null;
  if (!VALID_REGIONS.includes(requestRegion)) return null;
  if (!Number.isInteger(hourUtc) || hourUtc < 0 || hourUtc > 23) return null;

  return { networkZone, deviceTrust, requestRegion, hourUtc };
}

function applySubjectOverrides(
  base: SubjectAttributes,
  overrides: unknown
): SubjectAttributes {
  if (!overrides || typeof overrides !== 'object') return base;
  const raw = overrides as Record<string, unknown>;
  const updated: SubjectAttributes = { ...base };

  if (typeof raw.mfaVerified === 'boolean') {
    updated.mfaVerified = raw.mfaVerified;
  }
  if (
    typeof raw.clearanceLevel === 'number' &&
    [1, 2, 3, 4].includes(raw.clearanceLevel)
  ) {
    updated.clearanceLevel = raw.clearanceLevel as ClearanceLevel;
  }
  if (
    typeof raw.tenantId === 'string' &&
    ['tenant-acme', 'tenant-globex', 'platform'].includes(raw.tenantId)
  ) {
    updated.tenantId = raw.tenantId as SubjectAttributes['tenantId'];
  }
  if (
    typeof raw.department === 'string' &&
    ['engineering', 'finance', 'security', 'analytics', 'partner-ops'].includes(raw.department)
  ) {
    updated.department = raw.department as SubjectAttributes['department'];
  }
  if (
    typeof raw.employmentType === 'string' &&
    ['fte', 'contractor', 'external-partner'].includes(raw.employmentType)
  ) {
    updated.employmentType = raw.employmentType as SubjectAttributes['employmentType'];
  }

  return updated;
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  app.get('/api/bootstrap', (_req, res) => {
    res.json({
      personas: USER_PERSONAS,
      resources: DATA_TABLES,
      policies: activePolicies,
      auditLogs,
      scenarios: SCENARIO_TESTS,
    });
  });

  app.post('/api/data/query', (req, res) => {
    const body = req.body as Record<string, unknown>;
    const personaId = typeof body.personaId === 'string' ? body.personaId : '';
    const resourceId = typeof body.resourceId === 'string' ? body.resourceId : '';
    const action = body.action as ActionType;
    const environment = sanitizeEnvironment(body.environment);

    const basePersona = USER_PERSONAS.find((p) => p.id === personaId);
    const resource = DATA_TABLES.find((r) => r.id === resourceId);

    if (!basePersona || !resource || !VALID_ACTIONS.includes(action) || !environment) {
      res.status(400).json({
        error: 'Invalid access request payload. Verify personaId, resourceId, action, and environment attributes.',
      });
      return;
    }

    const subject = applySubjectOverrides(basePersona, body.subjectOverrides);
    const accessRequest: AccessRequest = {
      subject,
      resource,
      action,
      environment,
    };

    const auditId = `AUD-${crypto.randomUUID().slice(0, 8).toUpperCase()}`;
    const rows = TABLE_ROWS[resource.id] ?? [];
    const result = enforceDataAccess(accessRequest, rows, activePolicies, auditId);
    const auditEntry = createAuditEntry(accessRequest, auditId, result);

    auditLogs.unshift(auditEntry);
    if (auditLogs.length > 250) {
      auditLogs.length = 250;
    }

    const statusCode = result.decision.decision === 'ALLOW' ? 200 : 403;
    res.status(statusCode).json({
      httpStatus: statusCode,
      request: accessRequest,
      result,
      auditEntry,
    });
  });

  app.get('/api/policies', (_req, res) => {
    res.json({ policies: activePolicies });
  });

  app.patch('/api/policies/:id', (req, res) => {
    const policyId = req.params.id;
    const target = activePolicies.find((p) => p.id === policyId);
    if (!target) {
      res.status(404).json({ error: 'Policy not found.' });
      return;
    }

    const body = req.body as Record<string, unknown>;
    if (typeof body.enabled === 'boolean') {
      target.enabled = body.enabled;
    }
    if (typeof body.priority === 'number' && Number.isFinite(body.priority)) {
      target.priority = Math.max(1, Math.min(200, Math.round(body.priority)));
    }
    if (body.obligations && typeof body.obligations === 'object') {
      const ob = body.obligations as Record<string, unknown>;
      target.obligations = {
        ...target.obligations,
        ...(typeof ob.scopeRowsToSubjectTenant === 'boolean'
          ? { scopeRowsToSubjectTenant: ob.scopeRowsToSubjectTenant }
          : {}),
        ...(typeof ob.maskPiiColumns === 'boolean'
          ? { maskPiiColumns: ob.maskPiiColumns }
          : {}),
      };
    }

    res.json({ policy: target, policies: activePolicies });
  });

  app.post('/api/policies', (req, res) => {
    const body = req.body as Record<string, unknown>;
    const name = typeof body.name === 'string' ? body.name.trim() : '';
    const description = typeof body.description === 'string' ? body.description.trim() : '';
    const effect = body.effect === 'ALLOW' || body.effect === 'DENY' ? body.effect : null;
    const priority = Number(body.priority);
    const rawConditions = Array.isArray(body.conditions) ? body.conditions : [];

    if (!name || !effect || !Number.isFinite(priority) || rawConditions.length === 0) {
      res.status(400).json({ error: 'Policy requires name, effect, priority, and at least one condition.' });
      return;
    }

    const validatedConditions: PolicyCondition[] = [];
    for (const cond of rawConditions) {
      if (!cond || typeof cond !== 'object') continue;
      const c = cond as Record<string, unknown>;
      if (
        typeof c.attribute === 'string' &&
        typeof c.operator === 'string' &&
        c.value !== undefined &&
        typeof c.label === 'string'
      ) {
        validatedConditions.push({
          attribute: c.attribute as PolicyCondition['attribute'],
          operator: c.operator as PolicyCondition['operator'],
          value: c.value as PolicyCondition['value'],
          label: c.label,
        });
      }
    }

    if (validatedConditions.length === 0) {
      res.status(400).json({ error: 'No valid conditions provided.' });
      return;
    }

    const idPrefix = effect === 'DENY' ? 'POL-DENY-CUSTOM' : 'POL-ALLOW-CUSTOM';
    const newPolicy: AbacPolicy = {
      id: `${idPrefix}-${String(activePolicies.length + 1).padStart(2, '0')}`,
      name: name.slice(0, 120),
      effect,
      priority: Math.max(1, Math.min(200, Math.round(priority))),
      description: description.slice(0, 280) || 'Custom ABAC rule created in Policy Engine.',
      enabled: true,
      conditions: validatedConditions,
      ...(effect === 'ALLOW' && body.obligations && typeof body.obligations === 'object'
        ? {
            obligations: {
              scopeRowsToSubjectTenant: Boolean(
                (body.obligations as Record<string, unknown>).scopeRowsToSubjectTenant
              ),
              maskPiiColumns: Boolean(
                (body.obligations as Record<string, unknown>).maskPiiColumns
              ),
            },
          }
        : {}),
    };

    activePolicies.unshift(newPolicy);
    res.status(201).json({ policy: newPolicy, policies: activePolicies });
  });

  app.post('/api/policies/reset', (_req, res) => {
    activePolicies = structuredClone(DEFAULT_POLICIES);
    res.json({ policies: activePolicies });
  });

  app.post('/api/scenarios/run', (_req, res) => {
    const results: ScenarioTestResult[] = [];

    for (const testCase of SCENARIO_TESTS) {
      const basePersona = USER_PERSONAS.find((p) => p.id === testCase.personaId);
      const resource = DATA_TABLES.find((r) => r.id === testCase.resourceId);
      if (!basePersona || !resource) continue;

      const subject = applySubjectOverrides(basePersona, testCase.subjectOverrides);
      const accessRequest: AccessRequest = {
        subject,
        resource,
        action: testCase.action,
        environment: testCase.environment,
      };

      const auditId = `AUD-${crypto.randomUUID().slice(0, 8).toUpperCase()}`;
      const enforcement = enforceDataAccess(
        accessRequest,
        TABLE_ROWS[resource.id] ?? [],
        activePolicies,
        auditId
      );

      auditLogs.unshift(createAuditEntry(accessRequest, auditId, enforcement));

      results.push({
        testCase,
        passed: enforcement.decision.decision === testCase.expectedDecision,
        actualDecision: enforcement.decision.decision,
        actualReason: enforcement.decision.reason,
        returnedRows: enforcement.returnedRows,
        maskedColumns: enforcement.maskedColumns,
        evaluationLatencyMs: enforcement.decision.evaluationLatencyMs,
      });
    }

    if (auditLogs.length > 250) {
      auditLogs.length = 250;
    }

    const passedCount = results.filter((r) => r.passed).length;
    res.json({
      results,
      passedCount,
      totalCount: results.length,
      auditLogs,
    });
  });

  app.get('/api/audit-logs', (_req, res) => {
    res.json({ auditLogs });
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    if (fs.existsSync(distDir)) {
      app.use(express.static(distDir));
      app.get('*', (_req, res) => {
        res.sendFile(path.join(distDir, 'index.html'));
      });
    }
  }

  const PORT = Number(process.env.PORT) || 3000;
  app.listen(PORT, '0.0.0.0', () => {
    console.log(`StrataGuard ABAC server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start StrataGuard server:', err);
  process.exit(1);
});
