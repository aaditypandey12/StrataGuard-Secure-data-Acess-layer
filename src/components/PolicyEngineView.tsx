import { Plus, RotateCcw } from 'lucide-react';
import { useState } from 'react';
import type {
  AbacPolicy,
  AttributePath,
  ConditionOperator,
  PolicyCondition,
} from '../abac/types';

interface PolicyEngineViewProps {
  policies: AbacPolicy[];
  onTogglePolicy: (id: string, enabled: boolean) => Promise<void>;
  onCreatePolicy: (payload: {
    name: string;
    description: string;
    effect: 'ALLOW' | 'DENY';
    priority: number;
    conditions: PolicyCondition[];
    obligations?: { scopeRowsToSubjectTenant?: boolean; maskPiiColumns?: boolean };
  }) => Promise<void>;
  onResetPolicies: () => Promise<void>;
}

const ATTRIBUTE_OPTIONS: Array<{
  value: AttributePath;
  label: string;
  sampleHint: string;
}> = [
  { value: 'subject.department', label: 'Subject Department', sampleHint: 'finance, engineering, security' },
  { value: 'subject.tenantId', label: 'Subject Tenant ID', sampleHint: 'tenant-acme, tenant-globex, platform' },
  { value: 'subject.clearanceLevel', label: 'Subject Clearance (1-4)', sampleHint: '3' },
  { value: 'subject.employmentType', label: 'Subject Employment Type', sampleHint: 'fte, contractor, external-partner' },
  { value: 'subject.mfaVerified', label: 'Subject MFA Verified', sampleHint: 'true or false' },
  { value: 'resource.id', label: 'Resource Table ID', sampleHint: 'tenant_revenue_ledger' },
  { value: 'resource.classification', label: 'Resource Classification', sampleHint: 'public, internal, confidential, restricted' },
  { value: 'resource.containsPII', label: 'Resource Contains PII', sampleHint: 'true or false' },
  { value: 'action', label: 'Requested Action', sampleHint: 'read, query_aggregate, export, modify_schema' },
  { value: 'environment.networkZone', label: 'Environment Network Zone', sampleHint: 'corporate-vpn, office-lan, public-internet' },
  { value: 'environment.deviceTrust', label: 'Environment Device Trust', sampleHint: 'managed-compliant, byod-unverified' },
  { value: 'environment.hourUtc', label: 'Environment Hour (UTC)', sampleHint: '14' },
];

export function PolicyEngineView({
  policies,
  onTogglePolicy,
  onCreatePolicy,
  onResetPolicies,
}: PolicyEngineViewProps) {
  const [effectFilter, setEffectFilter] = useState<'ALL' | 'DENY' | 'ALLOW'>('ALL');
  const [showBuilder, setShowBuilder] = useState(false);

  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [effect, setEffect] = useState<'ALLOW' | 'DENY'>('DENY');
  const [priority, setPriority] = useState(92);
  const [attribute, setAttribute] = useState<AttributePath>('environment.networkZone');
  const [operator, setOperator] = useState<ConditionOperator>('eq');
  const [rawValue, setRawValue] = useState('public-internet');
  const [scopeTenant, setScopeTenant] = useState(true);
  const [maskPii, setMaskPii] = useState(true);
  const [formError, setFormError] = useState('');

  const filteredPolicies = policies.filter((p) =>
    effectFilter === 'ALL' ? true : p.effect === effectFilter
  );

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');
    if (!name.trim() || !rawValue.trim()) {
      setFormError('Rule name and condition value are required.');
      return;
    }

    let parsedValue: string | number | boolean | string[] = rawValue.trim();
    if (operator === 'in' || operator === 'not_in') {
      parsedValue = rawValue
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);
    } else if (parsedValue === 'true') {
      parsedValue = true;
    } else if (parsedValue === 'false') {
      parsedValue = false;
    } else if (
      attribute === 'subject.clearanceLevel' ||
      attribute === 'environment.hourUtc'
    ) {
      const num = Number(parsedValue);
      if (Number.isNaN(num)) {
        setFormError('Selected attribute requires a numeric value.');
        return;
      }
      parsedValue = num;
    }

    const attrLabel =
      ATTRIBUTE_OPTIONS.find((a) => a.value === attribute)?.label ?? attribute;

    await onCreatePolicy({
      name: name.trim(),
      description: description.trim(),
      effect,
      priority,
      conditions: [
        {
          attribute,
          operator,
          value: parsedValue,
          label: `${attrLabel} ${operator} ${rawValue.trim()}`,
        },
      ],
      obligations:
        effect === 'ALLOW'
          ? { scopeRowsToSubjectTenant: scopeTenant, maskPiiColumns: maskPii }
          : undefined,
    });

    setName('');
    setDescription('');
    setShowBuilder(false);
  };

  return (
    <div className="space-y-6">
      <section className="rounded-lg border border-slate-200 bg-white p-5">
        <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div>
            <h1 className="font-display text-lg font-semibold text-slate-950">
              ABAC Policy Engine
            </h1>
            <p className="mt-1 text-sm text-slate-600">
              Active rules evaluated using the <span className="font-mono">deny-overrides</span> combining algorithm across Subject, Resource, Action, and Environment attributes.
            </p>
          </div>
          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={onResetPolicies}
              className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              Reset Defaults
            </button>
            <button
              type="button"
              onClick={() => setShowBuilder((v) => !v)}
              className="inline-flex items-center gap-1.5 rounded-md bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              {showBuilder ? 'Close Rule Builder' : 'New Policy Rule'}
            </button>
          </div>
        </div>

        {/* Filter bar */}
        <div className="mt-5 flex flex-wrap items-center justify-between gap-4 border-t border-slate-100 pt-4">
          <div className="flex items-center gap-1 rounded-md bg-slate-100 p-1">
            {(['ALL', 'DENY', 'ALLOW'] as const).map((tab) => (
              <button
                key={tab}
                type="button"
                onClick={() => setEffectFilter(tab)}
                className={`px-3 py-1.5 text-xs font-medium rounded transition-colors ${
                  effectFilter === tab
                    ? 'bg-white text-slate-950 shadow-xs'
                    : 'text-slate-600 hover:text-slate-950'
                }`}
              >
                {tab === 'ALL' ? `All Rules (${policies.length})` : `${tab} Rules`}
              </button>
            ))}
          </div>
          <div className="text-xs text-slate-500 tabular-nums">
            {policies.filter((p) => p.enabled).length} of {policies.length} rules enabled
          </div>
        </div>
      </section>

      {/* Inline Policy Rule Builder */}
      {showBuilder && (
        <section className="rounded-lg border border-blue-200 bg-white p-5">
          <h2 className="font-display text-sm font-semibold text-slate-950">
            Create Custom ABAC Rule
          </h2>
          <form onSubmit={handleSubmit} className="mt-4 space-y-4">
            <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
              <div className="md:col-span-2">
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Policy Name
                </label>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g., Block Contractor Access to EU Region"
                  className="w-full rounded-md border border-slate-200 px-3 py-2 text-sm text-slate-900 focus:border-blue-700 focus:outline-none"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Effect
                  </label>
                  <select
                    value={effect}
                    onChange={(e) => setEffect(e.target.value as 'ALLOW' | 'DENY')}
                    className="w-full rounded-md border border-slate-200 bg-white px-3 py-2 font-mono text-xs text-slate-900 focus:border-blue-700 focus:outline-none"
                  >
                    <option value="DENY">DENY</option>
                    <option value="ALLOW">ALLOW</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Priority
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={200}
                    value={priority}
                    onChange={(e) => setPriority(Number(e.target.value))}
                    className="w-full rounded-md border border-slate-200 px-3 py-2 font-mono text-xs text-slate-900 tabular-nums focus:border-blue-700 focus:outline-none"
                  />
                </div>
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Description
              </label>
              <input
                type="text"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Explain the security or compliance rationale for this rule"
                className="w-full rounded-md border border-slate-200 px-3 py-2 text-sm text-slate-900 focus:border-blue-700 focus:outline-none"
              />
            </div>

            <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Attribute
                </label>
                <select
                  value={attribute}
                  onChange={(e) => setAttribute(e.target.value as AttributePath)}
                  className="w-full rounded-md border border-slate-200 bg-white px-3 py-2 font-mono text-xs text-slate-900 focus:border-blue-700 focus:outline-none"
                >
                  {ATTRIBUTE_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.value}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Operator
                </label>
                <select
                  value={operator}
                  onChange={(e) => setOperator(e.target.value as ConditionOperator)}
                  className="w-full rounded-md border border-slate-200 bg-white px-3 py-2 font-mono text-xs text-slate-900 focus:border-blue-700 focus:outline-none"
                >
                  <option value="eq">eq (equals)</option>
                  <option value="neq">neq (not equals)</option>
                  <option value="in">in (comma-separated list)</option>
                  <option value="not_in">not_in (comma-separated list)</option>
                  <option value="gte">gte (&gt;= numeric)</option>
                  <option value="lte">lte (&lt;= numeric)</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Match Value
                </label>
                <input
                  type="text"
                  value={rawValue}
                  onChange={(e) => setRawValue(e.target.value)}
                  placeholder={
                    ATTRIBUTE_OPTIONS.find((a) => a.value === attribute)?.sampleHint
                  }
                  className="w-full rounded-md border border-slate-200 px-3 py-2 font-mono text-xs text-slate-900 focus:border-blue-700 focus:outline-none"
                />
              </div>
            </div>

            {effect === 'ALLOW' && (
              <div className="flex flex-wrap items-center gap-6 pt-1 text-xs text-slate-700">
                <label className="inline-flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={scopeTenant}
                    onChange={(e) => setScopeTenant(e.target.checked)}
                    className="rounded border-slate-300 text-blue-700"
                  />
                  Enforce tenant row-level isolation
                </label>
                <label className="inline-flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={maskPii}
                    onChange={(e) => setMaskPii(e.target.checked)}
                    className="rounded border-slate-300 text-blue-700"
                  />
                  Mask PII columns on output
                </label>
              </div>
            )}

            {formError && (
              <p className="text-xs font-medium text-red-700">{formError}</p>
            )}

            <div className="flex items-center justify-end gap-3 border-t border-slate-100 pt-4">
              <button
                type="button"
                onClick={() => setShowBuilder(false)}
                className="rounded-md border border-slate-200 px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="rounded-md bg-blue-700 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-800"
              >
                Save Policy Rule
              </button>
            </div>
          </form>
        </section>
      )}

      {/* Policy List */}
      <div className="divide-y divide-slate-200 rounded-lg border border-slate-200 bg-white">
        {filteredPolicies.map((policy) => (
          <div
            key={policy.id}
            className={`p-5 transition-colors ${
              policy.enabled ? 'bg-white' : 'bg-slate-50/70 opacity-75'
            }`}
          >
            <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2.5 text-xs">
                  <span className="font-mono font-semibold text-slate-900">
                    {policy.id}
                  </span>
                  <span className="text-slate-300" aria-hidden="true">
                    ·
                  </span>
                  <span
                    className={`font-mono font-semibold ${
                      policy.effect === 'DENY'
                        ? 'text-red-700'
                        : 'text-emerald-700'
                    }`}
                  >
                    {policy.effect}
                  </span>
                  <span className="text-slate-300" aria-hidden="true">
                    ·
                  </span>
                  <span className="font-mono text-slate-600 tabular-nums">
                    Priority {policy.priority}
                  </span>
                </div>
                <h3 className="mt-1 font-display text-sm font-semibold text-slate-950">
                  {policy.name}
                </h3>
                <p className="mt-1 text-xs text-slate-600 leading-relaxed">
                  {policy.description}
                </p>

                {/* Conditions rendered as clean monospace attribute predicates */}
                <div className="mt-3 space-y-1">
                  {policy.conditions.map((cond, idx) => (
                    <div
                      key={idx}
                      className="font-mono text-[11px] text-slate-700"
                    >
                      <span className="text-slate-400">IF </span>
                      <span className="font-medium text-slate-900">
                        {cond.attribute}
                      </span>{' '}
                      <span className="text-blue-700">{cond.operator}</span>{' '}
                      <span>
                        {Array.isArray(cond.value)
                          ? `[${cond.value.join(', ')}]`
                          : String(cond.value)}
                      </span>
                    </div>
                  ))}
                </div>

                {policy.obligations && (
                  <div className="mt-2.5 font-mono text-[11px] text-slate-600">
                    Obligations: rowTenantScope=
                    {String(Boolean(policy.obligations.scopeRowsToSubjectTenant))} ·
                    maskPII={String(Boolean(policy.obligations.maskPiiColumns))}
                  </div>
                )}
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => onTogglePolicy(policy.id, !policy.enabled)}
                  className={`rounded-md border px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                    policy.enabled
                      ? 'border-slate-300 bg-white text-slate-800 hover:bg-slate-50'
                      : 'border-slate-200 bg-slate-100 text-slate-600 hover:bg-slate-200'
                  }`}
                >
                  {policy.enabled ? 'Disable Rule' : 'Enable Rule'}
                </button>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
