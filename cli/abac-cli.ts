import crypto from 'crypto';
import { DATA_TABLES, TABLE_ROWS } from '../src/abac/data';
import { enforceDataAccess } from '../src/abac/pep';
import { USER_PERSONAS } from '../src/abac/personas';
import { DEFAULT_POLICIES } from '../src/abac/policies';
import { SCENARIO_TESTS } from '../src/abac/scenarios';

function runCliVerification() {
  console.log('\n=== StrataGuard ABAC Policy Decision & Enforcement CLI ===\n');
  let passed = 0;

  for (const testCase of SCENARIO_TESTS) {
    const basePersona = USER_PERSONAS.find((p) => p.id === testCase.personaId);
    const resource = DATA_TABLES.find((r) => r.id === testCase.resourceId);
    if (!basePersona || !resource) continue;

    const subject = {
      ...basePersona,
      ...(testCase.subjectOverrides ?? {}),
    };

    const auditId = `CLI-${crypto.randomUUID().slice(0, 8).toUpperCase()}`;
    const result = enforceDataAccess(
      {
        subject,
        resource,
        action: testCase.action,
        environment: testCase.environment,
      },
      TABLE_ROWS[resource.id] ?? [],
      DEFAULT_POLICIES,
      auditId
    );

    const ok = result.decision.decision === testCase.expectedDecision;
    if (ok) passed += 1;

    console.log(
      `[${ok ? 'PASS' : 'FAIL'}] ${testCase.id} — ${testCase.title}`
    );
    console.log(
      `  Subject: ${subject.name} (${subject.tenantId}, ${subject.department}, L${subject.clearanceLevel}, MFA=${subject.mfaVerified})`
    );
    console.log(
      `  Target : ${resource.tableName} [${testCase.action}] | Net=${testCase.environment.networkZone}, Device=${testCase.environment.deviceTrust}, UTC=${testCase.environment.hourUtc}:00`
    );
    console.log(
      `  Result : ${result.decision.decision} (Expected ${testCase.expectedDecision}) | Rows=${result.returnedRows}/${result.totalTableRows} | Masked=[${result.maskedColumns.join(', ')}]`
    );
    console.log(`  Reason : ${result.decision.reason}\n`);
  }

  console.log(`Summary: ${passed}/${SCENARIO_TESTS.length} scenarios passed.\n`);
  if (passed !== SCENARIO_TESTS.length) {
    process.exitCode = 1;
  }
}

runCliVerification();
