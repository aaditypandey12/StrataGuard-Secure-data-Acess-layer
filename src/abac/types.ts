export type TenantId = 'tenant-acme' | 'tenant-globex' | 'platform';

export type Department =
  | 'engineering'
  | 'finance'
  | 'security'
  | 'analytics'
  | 'partner-ops';

export type ClearanceLevel = 1 | 2 | 3 | 4;

export type EmploymentType = 'fte' | 'contractor' | 'external-partner';

export type DataClassification = 'public' | 'internal' | 'confidential' | 'restricted';

export type ActionType = 'read' | 'query_aggregate' | 'export' | 'modify_schema';

export type NetworkZone = 'corporate-vpn' | 'office-lan' | 'public-internet';

export type DeviceTrust = 'managed-compliant' | 'byod-unverified';

export type RegionCode = 'us-east' | 'eu-west' | 'ap-south' | 'global';

export interface SubjectAttributes {
  id: string;
  name: string;
  title: string;
  avatarUrl: string;
  tenantId: TenantId;
  department: Department;
  clearanceLevel: ClearanceLevel;
  employmentType: EmploymentType;
  mfaVerified: boolean;
  allowedRegions: RegionCode[];
}

export interface DataColumn {
  key: string;
  label: string;
  type: 'string' | 'number' | 'currency' | 'date';
  pii?: boolean;
}

export interface ResourceAttributes {
  id: string;
  tableName: string;
  domain: string;
  description: string;
  ownerTenant: TenantId | 'multi-tenant';
  classification: DataClassification;
  containsPII: boolean;
  region: RegionCode;
  columns: DataColumn[];
}

export interface EnvironmentAttributes {
  networkZone: NetworkZone;
  hourUtc: number;
  deviceTrust: DeviceTrust;
  requestRegion: Exclude<RegionCode, 'global'>;
}

export interface AccessRequest {
  subject: SubjectAttributes;
  resource: ResourceAttributes;
  action: ActionType;
  environment: EnvironmentAttributes;
}

export type AttributePath =
  | 'subject.tenantId'
  | 'subject.department'
  | 'subject.clearanceLevel'
  | 'subject.employmentType'
  | 'subject.mfaVerified'
  | 'subject.allowedRegions'
  | 'resource.id'
  | 'resource.classification'
  | 'resource.containsPII'
  | 'resource.region'
  | 'action'
  | 'environment.networkZone'
  | 'environment.hourUtc'
  | 'environment.deviceTrust'
  | 'environment.requestRegion';

export type ConditionOperator =
  | 'eq'
  | 'neq'
  | 'in'
  | 'not_in'
  | 'gte'
  | 'lte'
  | 'contains'
  | 'not_contains'
  | 'resource_region_not_in_subject';

export interface PolicyCondition {
  attribute: AttributePath;
  operator: ConditionOperator;
  value: string | number | boolean | string[];
  label: string;
}

export interface PolicyObligations {
  scopeRowsToSubjectTenant?: boolean;
  maskPiiColumns?: boolean;
  maxExportRows?: number;
}

export interface AbacPolicy {
  id: string;
  name: string;
  effect: 'ALLOW' | 'DENY';
  priority: number;
  description: string;
  enabled: boolean;
  conditions: PolicyCondition[];
  obligations?: PolicyObligations;
}

export interface ConditionTrace {
  attribute: string;
  operator: ConditionOperator;
  expected: string;
  actual: string;
  passed: boolean;
  label: string;
}

export interface PolicyEvaluationTrace {
  policyId: string;
  policyName: string;
  effect: 'ALLOW' | 'DENY';
  priority: number;
  enabled: boolean;
  matched: boolean;
  conditionTraces: ConditionTrace[];
}

export interface PolicyDecision {
  decision: 'ALLOW' | 'DENY';
  combiningAlgorithm: 'deny-overrides';
  reason: string;
  matchedAllowPolicies: string[];
  matchedDenyPolicies: string[];
  obligations: PolicyObligations;
  evaluationLatencyMs: number;
  traces: PolicyEvaluationTrace[];
}

export type SampleRow = Record<string, string | number>;

export interface EnforcementResult {
  decision: PolicyDecision;
  data: SampleRow[];
  totalTableRows: number;
  returnedRows: number;
  filteredOutRows: number;
  maskedColumns: string[];
  auditId: string;
}

export interface AuditLogEntry {
  id: string;
  timestamp: string;
  subjectId: string;
  subjectName: string;
  subjectTenant: TenantId;
  subjectDepartment: Department;
  subjectClearance: ClearanceLevel;
  resourceId: string;
  resourceName: string;
  resourceClassification: DataClassification;
  action: ActionType;
  environment: EnvironmentAttributes;
  decision: 'ALLOW' | 'DENY';
  reason: string;
  matchedPolicies: string[];
  obligationsApplied: string[];
  rowsReturned: number;
  maskedColumns: string[];
  evaluationLatencyMs: number;
}

export interface ScenarioTestCase {
  id: string;
  title: string;
  category: string;
  personaId: string;
  resourceId: string;
  action: ActionType;
  environment: EnvironmentAttributes;
  subjectOverrides?: Partial<Pick<SubjectAttributes, 'mfaVerified' | 'clearanceLevel'>>;
  expectedDecision: 'ALLOW' | 'DENY';
  expectedObligationSummary: string;
}

export interface ScenarioTestResult {
  testCase: ScenarioTestCase;
  passed: boolean;
  actualDecision: 'ALLOW' | 'DENY';
  actualReason: string;
  returnedRows: number;
  maskedColumns: string[];
  evaluationLatencyMs: number;
}
