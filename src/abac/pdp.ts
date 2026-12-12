import type {
  AbacPolicy,
  AccessRequest,
  AttributePath,
  ConditionTrace,
  PolicyCondition,
  PolicyDecision,
  PolicyEvaluationTrace,
  PolicyObligations,
} from './types';

function resolveAttributeValue(
  request: AccessRequest,
  path: AttributePath
): string | number | boolean | string[] {
  switch (path) {
    case 'subject.tenantId':
      return request.subject.tenantId;
    case 'subject.department':
      return request.subject.department;
    case 'subject.clearanceLevel':
      return request.subject.clearanceLevel;
    case 'subject.employmentType':
      return request.subject.employmentType;
    case 'subject.mfaVerified':
      return request.subject.mfaVerified;
    case 'subject.allowedRegions':
      return request.subject.allowedRegions;
    case 'resource.id':
      return request.resource.id;
    case 'resource.classification':
      return request.resource.classification;
    case 'resource.containsPII':
      return request.resource.containsPII;
    case 'resource.region':
      return request.resource.region;
    case 'action':
      return request.action;
    case 'environment.networkZone':
      return request.environment.networkZone;
    case 'environment.hourUtc':
      return request.environment.hourUtc;
    case 'environment.deviceTrust':
      return request.environment.deviceTrust;
    case 'environment.requestRegion':
      return request.environment.requestRegion;
  }
}

function formatTraceValue(val: unknown): string {
  if (Array.isArray(val)) {
    return `[${val.join(', ')}]`;
  }
  return String(val);
}

function evaluateCondition(
  request: AccessRequest,
  condition: PolicyCondition
): ConditionTrace {
  const actual = resolveAttributeValue(request, condition.attribute);
  const expected = condition.value;
  let passed = false;

  switch (condition.operator) {
    case 'eq':
      passed = actual === expected;
      break;
    case 'neq':
      passed = actual !== expected;
      break;
    case 'in':
      passed = Array.isArray(expected) && expected.includes(String(actual));
      break;
    case 'not_in':
      passed = Array.isArray(expected) && !expected.includes(String(actual));
      break;
    case 'gte':
      passed = typeof actual === 'number' && typeof expected === 'number' && actual >= expected;
      break;
    case 'lte':
      passed = typeof actual === 'number' && typeof expected === 'number' && actual <= expected;
      break;
    case 'contains':
      passed = Array.isArray(actual) && actual.includes(String(expected));
      break;
    case 'not_contains':
      passed = Array.isArray(actual) && !actual.includes(String(expected));
      break;
    case 'resource_region_not_in_subject': {
      const resourceRegion = String(actual);
      passed =
        resourceRegion !== 'global' &&
        !request.subject.allowedRegions.includes(resourceRegion as typeof request.subject.allowedRegions[number]);
      break;
    }
  }

  return {
    attribute: condition.attribute,
    operator: condition.operator,
    expected:
      condition.operator === 'resource_region_not_in_subject'
        ? `not in [${request.subject.allowedRegions.join(', ')}]`
        : formatTraceValue(expected),
    actual: formatTraceValue(actual),
    passed,
    label: condition.label,
  };
}

export function evaluateAccessRequest(
  request: AccessRequest,
  policies: AbacPolicy[]
): PolicyDecision {
  const startTime = performance.now();

  const sortedPolicies = [...policies].sort((a, b) => b.priority - a.priority);
  const traces: PolicyEvaluationTrace[] = [];
  const matchedDenyPolicies: AbacPolicy[] = [];
  const matchedAllowPolicies: AbacPolicy[] = [];

  for (const policy of sortedPolicies) {
    if (!policy.enabled) {
      traces.push({
        policyId: policy.id,
        policyName: policy.name,
        effect: policy.effect,
        priority: policy.priority,
        enabled: false,
        matched: false,
        conditionTraces: [],
      });
      continue;
    }

    const conditionTraces = policy.conditions.map((cond) =>
      evaluateCondition(request, cond)
    );
    const matched =
      conditionTraces.length > 0 && conditionTraces.every((c) => c.passed);

    traces.push({
      policyId: policy.id,
      policyName: policy.name,
      effect: policy.effect,
      priority: policy.priority,
      enabled: true,
      matched,
      conditionTraces,
    });

    if (matched) {
      if (policy.effect === 'DENY') {
        matchedDenyPolicies.push(policy);
      } else {
        matchedAllowPolicies.push(policy);
      }
    }
  }

  const elapsedMs = Math.max(0.05, Number((performance.now() - startTime).toFixed(2)));

  // Deny-Overrides Combining Algorithm (Zero-Trust Default Deny)
  if (matchedDenyPolicies.length > 0) {
    const primaryDeny = matchedDenyPolicies[0];
    return {
      decision: 'DENY',
      combiningAlgorithm: 'deny-overrides',
      reason: `Denied by ${primaryDeny.id}: ${primaryDeny.name}`,
      matchedAllowPolicies: matchedAllowPolicies.map((p) => p.id),
      matchedDenyPolicies: matchedDenyPolicies.map((p) => p.id),
      obligations: {},
      evaluationLatencyMs: elapsedMs,
      traces,
    };
  }

  if (matchedAllowPolicies.length > 0) {
    const combinedObligations: PolicyObligations = matchedAllowPolicies.reduce<PolicyObligations>(
      (acc, policy) => {
        const ob = policy.obligations;
        if (!ob) return acc;
        return {
          scopeRowsToSubjectTenant:
            acc.scopeRowsToSubjectTenant === false || ob.scopeRowsToSubjectTenant === false
              ? false
              : Boolean(acc.scopeRowsToSubjectTenant || ob.scopeRowsToSubjectTenant),
          maskPiiColumns:
            acc.maskPiiColumns === false || ob.maskPiiColumns === false
              ? false
              : Boolean(acc.maskPiiColumns || ob.maskPiiColumns),
          maxExportRows: ob.maxExportRows ?? acc.maxExportRows,
        };
      },
      {}
    );

    const primaryAllow = matchedAllowPolicies[0];
    return {
      decision: 'ALLOW',
      combiningAlgorithm: 'deny-overrides',
      reason: `Permitted by ${primaryAllow.id}: ${primaryAllow.name}`,
      matchedAllowPolicies: matchedAllowPolicies.map((p) => p.id),
      matchedDenyPolicies: [],
      obligations: combinedObligations,
      evaluationLatencyMs: elapsedMs,
      traces,
    };
  }

  return {
    decision: 'DENY',
    combiningAlgorithm: 'deny-overrides',
    reason: 'Implicit Default Deny: No active ALLOW policy matched all request attributes.',
    matchedAllowPolicies: [],
    matchedDenyPolicies: [],
    obligations: {},
    evaluationLatencyMs: elapsedMs,
    traces,
  };
}
