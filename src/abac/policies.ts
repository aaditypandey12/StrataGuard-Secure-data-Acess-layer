import type { AbacPolicy } from './types';

export const DEFAULT_POLICIES: AbacPolicy[] = [
  {
    id: 'POL-DENY-01',
    name: 'Block Unmanaged Devices & Public Internet on Sensitive Tables',
    effect: 'DENY',
    priority: 100,
    enabled: true,
    description:
      'Denies access to Confidential or Restricted datasets whenever the request originates from the public internet or an unmanaged BYOD endpoint.',
    conditions: [
      {
        attribute: 'resource.classification',
        operator: 'in',
        value: ['confidential', 'restricted'],
        label: 'Resource classification is Confidential or Restricted',
      },
      {
        attribute: 'environment.networkZone',
        operator: 'eq',
        value: 'public-internet',
        label: 'Network zone is Public Internet',
      },
    ],
  },
  {
    id: 'POL-DENY-01B',
    name: 'Require Compliant Device for Confidential & Restricted Tables',
    effect: 'DENY',
    priority: 99,
    enabled: true,
    description:
      'Denies access to Confidential or Restricted datasets from unmanaged BYOD devices even over VPN.',
    conditions: [
      {
        attribute: 'resource.classification',
        operator: 'in',
        value: ['confidential', 'restricted'],
        label: 'Resource classification is Confidential or Restricted',
      },
      {
        attribute: 'environment.deviceTrust',
        operator: 'eq',
        value: 'byod-unverified',
        label: 'Device trust is BYOD Unverified',
      },
    ],
  },
  {
    id: 'POL-DENY-02',
    name: 'Enforce MFA for PII Access & Data Exports',
    effect: 'DENY',
    priority: 95,
    enabled: true,
    description:
      'Blocks any subject without verified MFA from accessing tables containing PII.',
    conditions: [
      {
        attribute: 'subject.mfaVerified',
        operator: 'eq',
        value: false,
        label: 'Subject MFA is not verified',
      },
      {
        attribute: 'resource.containsPII',
        operator: 'eq',
        value: true,
        label: 'Resource contains PII columns',
      },
    ],
  },
  {
    id: 'POL-DENY-02B',
    name: 'Enforce MFA for Bulk Export Actions',
    effect: 'DENY',
    priority: 94,
    enabled: true,
    description:
      'Blocks unverified-MFA sessions from performing bulk data exports regardless of dataset sensitivity.',
    conditions: [
      {
        attribute: 'subject.mfaVerified',
        operator: 'eq',
        value: false,
        label: 'Subject MFA is not verified',
      },
      {
        attribute: 'action',
        operator: 'eq',
        value: 'export',
        label: 'Action is Export',
      },
    ],
  },
  {
    id: 'POL-DENY-03',
    name: 'Prohibit External Partners from Exporting Raw Data',
    effect: 'DENY',
    priority: 90,
    enabled: true,
    description:
      'External partners may inspect approved views interactively but cannot export raw datasets.',
    conditions: [
      {
        attribute: 'subject.employmentType',
        operator: 'eq',
        value: 'external-partner',
        label: 'Subject is an External Partner',
      },
      {
        attribute: 'action',
        operator: 'eq',
        value: 'export',
        label: 'Action is Export',
      },
    ],
  },
  {
    id: 'POL-DENY-03B',
    name: 'Prohibit External Partners from PII Datasets',
    effect: 'DENY',
    priority: 89,
    enabled: true,
    description:
      'Prevents external partners from accessing any table flagged as containing customer or employee PII.',
    conditions: [
      {
        attribute: 'subject.employmentType',
        operator: 'eq',
        value: 'external-partner',
        label: 'Subject is an External Partner',
      },
      {
        attribute: 'resource.containsPII',
        operator: 'eq',
        value: true,
        label: 'Resource contains PII',
      },
    ],
  },
  {
    id: 'POL-DENY-04',
    name: 'Data Residency Region Enforcement',
    effect: 'DENY',
    priority: 85,
    enabled: true,
    description:
      'Blocks access when a regional dataset resides outside the subject’s authorized residency regions (platform scope exempt).',
    conditions: [
      {
        attribute: 'subject.tenantId',
        operator: 'neq',
        value: 'platform',
        label: 'Subject is tenant-scoped (not Platform)',
      },
      {
        attribute: 'resource.region',
        operator: 'neq',
        value: 'global',
        label: 'Resource is pinned to a specific region',
      },
      {
        attribute: 'resource.region',
        operator: 'resource_region_not_in_subject',
        value: 'subject.allowedRegions',
        label: 'Resource region is outside subject allowedRegions',
      },
    ],
  },
  {
    id: 'POL-DENY-05',
    name: 'Off-Hours Guard for Non-FTE Identities',
    effect: 'DENY',
    priority: 80,
    enabled: true,
    description:
      'Contractors and external partners are restricted to UTC business hours (08:00–20:00 UTC).',
    conditions: [
      {
        attribute: 'subject.employmentType',
        operator: 'neq',
        value: 'fte',
        label: 'Subject is Contractor or External Partner',
      },
      {
        attribute: 'environment.hourUtc',
        operator: 'lte',
        value: 7,
        label: 'Request time is before 08:00 UTC',
      },
    ],
  },
  {
    id: 'POL-DENY-05B',
    name: 'Late-Night Guard for Non-FTE Identities',
    effect: 'DENY',
    priority: 80,
    enabled: true,
    description:
      'Contractors and external partners are blocked after 20:00 UTC.',
    conditions: [
      {
        attribute: 'subject.employmentType',
        operator: 'neq',
        value: 'fte',
        label: 'Subject is Contractor or External Partner',
      },
      {
        attribute: 'environment.hourUtc',
        operator: 'gte',
        value: 21,
        label: 'Request time is 21:00 UTC or later',
      },
    ],
  },
  {
    id: 'POL-ALLOW-01',
    name: 'Tenant Finance & Analytics Revenue Access',
    effect: 'ALLOW',
    priority: 50,
    enabled: true,
    description:
      'Grants Finance and Analytics FTEs/cleared users access to their own tenant’s revenue ledger with PII columns masked.',
    conditions: [
      {
        attribute: 'resource.id',
        operator: 'eq',
        value: 'tenant_revenue_ledger',
        label: 'Resource is tenant_revenue_ledger',
      },
      {
        attribute: 'subject.department',
        operator: 'in',
        value: ['finance', 'analytics'],
        label: 'Subject department is Finance or Analytics',
      },
      {
        attribute: 'subject.clearanceLevel',
        operator: 'gte',
        value: 3,
        label: 'Subject clearance level >= 3',
      },
      {
        attribute: 'subject.mfaVerified',
        operator: 'eq',
        value: true,
        label: 'Subject MFA is verified',
      },
      {
        attribute: 'action',
        operator: 'in',
        value: ['read', 'query_aggregate', 'export'],
        label: 'Action is Read, Query Aggregate, or Export',
      },
    ],
    obligations: {
      scopeRowsToSubjectTenant: true,
      maskPiiColumns: true,
      maxExportRows: 1000,
    },
  },
  {
    id: 'POL-ALLOW-02',
    name: 'Tenant Product Telemetry Self-Service Access',
    effect: 'ALLOW',
    priority: 40,
    enabled: true,
    description:
      'Allows internal employees, contractors, and approved partners to query aggregated product telemetry scoped strictly to their tenant.',
    conditions: [
      {
        attribute: 'resource.id',
        operator: 'eq',
        value: 'product_telemetry_agg',
        label: 'Resource is product_telemetry_agg',
      },
      {
        attribute: 'subject.clearanceLevel',
        operator: 'gte',
        value: 1,
        label: 'Subject clearance level >= 1',
      },
      {
        attribute: 'action',
        operator: 'in',
        value: ['read', 'query_aggregate', 'export'],
        label: 'Action is Read, Query Aggregate, or Export',
      },
    ],
    obligations: {
      scopeRowsToSubjectTenant: true,
      maskPiiColumns: false,
    },
  },
  {
    id: 'POL-ALLOW-03',
    name: 'Security Officer Cross-Tenant Audit & PII Investigation',
    effect: 'ALLOW',
    priority: 60,
    enabled: true,
    description:
      'Grants Level-4 Security Officers on compliant managed devices full unmasked read/aggregate inspection across compliance and PII datasets.',
    conditions: [
      {
        attribute: 'subject.department',
        operator: 'eq',
        value: 'security',
        label: 'Subject department is Security',
      },
      {
        attribute: 'subject.clearanceLevel',
        operator: 'gte',
        value: 4,
        label: 'Subject clearance level >= 4',
      },
      {
        attribute: 'subject.mfaVerified',
        operator: 'eq',
        value: true,
        label: 'Subject MFA is verified',
      },
      {
        attribute: 'environment.deviceTrust',
        operator: 'eq',
        value: 'managed-compliant',
        label: 'Device is Managed & Compliant',
      },
      {
        attribute: 'environment.networkZone',
        operator: 'neq',
        value: 'public-internet',
        label: 'Network is Corporate VPN or Office LAN',
      },
      {
        attribute: 'action',
        operator: 'in',
        value: ['read', 'query_aggregate'],
        label: 'Action is Read or Query Aggregate',
      },
    ],
    obligations: {
      scopeRowsToSubjectTenant: false,
      maskPiiColumns: false,
    },
  },
  {
    id: 'POL-ALLOW-04',
    name: 'Platform Schema Governance (Office LAN Only)',
    effect: 'ALLOW',
    priority: 55,
    enabled: true,
    description:
      'Allows Level-4 Platform Security personnel to modify table schemas exclusively from the trusted Office LAN.',
    conditions: [
      {
        attribute: 'subject.tenantId',
        operator: 'eq',
        value: 'platform',
        label: 'Subject tenant scope is Platform',
      },
      {
        attribute: 'subject.clearanceLevel',
        operator: 'gte',
        value: 4,
        label: 'Subject clearance level >= 4',
      },
      {
        attribute: 'subject.mfaVerified',
        operator: 'eq',
        value: true,
        label: 'Subject MFA is verified',
      },
      {
        attribute: 'environment.networkZone',
        operator: 'eq',
        value: 'office-lan',
        label: 'Network zone is Office LAN',
      },
      {
        attribute: 'action',
        operator: 'eq',
        value: 'modify_schema',
        label: 'Action is Modify Schema',
      },
    ],
    obligations: {
      scopeRowsToSubjectTenant: false,
      maskPiiColumns: true,
    },
  },
];
