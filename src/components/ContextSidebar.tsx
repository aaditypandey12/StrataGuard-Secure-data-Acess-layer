import { RotateCcw } from 'lucide-react';
import type {
  ClearanceLevel,
  DeviceTrust,
  EnvironmentAttributes,
  NetworkZone,
  RegionCode,
  SubjectAttributes,
} from '../abac/types';

interface ContextSidebarProps {
  personas: SubjectAttributes[];
  selectedPersonaId: string;
  onSelectPersona: (id: string) => void;
  mfaOverride: boolean;
  onChangeMfa: (val: boolean) => void;
  clearanceOverride: ClearanceLevel;
  onChangeClearance: (val: ClearanceLevel) => void;
  environment: EnvironmentAttributes;
  onChangeEnvironment: (env: EnvironmentAttributes) => void;
  onResetContext: () => void;
}

const NETWORK_OPTIONS: Array<{ value: NetworkZone; label: string }> = [
  { value: 'corporate-vpn', label: 'Corp VPN' },
  { value: 'office-lan', label: 'Office LAN' },
  { value: 'public-internet', label: 'Public Net' },
];

const DEVICE_OPTIONS: Array<{ value: DeviceTrust; label: string }> = [
  { value: 'managed-compliant', label: 'Managed MDM' },
  { value: 'byod-unverified', label: 'BYOD Unverified' },
];

const REGION_OPTIONS: Array<{ value: Exclude<RegionCode, 'global'>; label: string }> = [
  { value: 'us-east', label: 'us-east' },
  { value: 'eu-west', label: 'eu-west' },
  { value: 'ap-south', label: 'ap-south' },
];

export function ContextSidebar({
  personas,
  selectedPersonaId,
  onSelectPersona,
  mfaOverride,
  onChangeMfa,
  clearanceOverride,
  onChangeClearance,
  environment,
  onChangeEnvironment,
  onResetContext,
}: ContextSidebarProps) {
  const activePersona =
    personas.find((p) => p.id === selectedPersonaId) ?? personas[0];

  if (!activePersona) return null;

  const isMutated =
    mfaOverride !== activePersona.mfaVerified ||
    clearanceOverride !== activePersona.clearanceLevel;

  return (
    <aside className="w-full lg:w-[300px] shrink-0 border-b lg:border-b-0 lg:border-r border-slate-200 bg-white p-5">
      <div className="flex items-center justify-between pb-4 border-b border-slate-100">
        <h2 className="font-display text-sm font-semibold text-slate-900">
          Request Context
        </h2>
        <button
          type="button"
          onClick={onResetContext}
          className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 hover:text-slate-950 transition-colors whitespace-nowrap shrink-0"
        >
          <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
          Reset
        </button>
      </div>

      {/* Persona Selector */}
      <div className="mt-5">
        <div className="text-xs font-medium text-slate-500 mb-2.5">
          Subject Persona
        </div>
        <div className="space-y-2">
          {personas.map((persona) => {
            const selected = persona.id === selectedPersonaId;
            return (
              <button
                key={persona.id}
                type="button"
                onClick={() => onSelectPersona(persona.id)}
                className={`w-full flex items-center gap-3 rounded-lg border p-2.5 text-left transition-colors ${
                  selected
                    ? 'border-blue-700 bg-blue-50/50'
                    : 'border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50'
                }`}
              >
                <div className="h-10 w-10 shrink-0 overflow-hidden rounded-md bg-slate-100 border border-slate-200 flex items-center justify-center text-xs font-semibold text-slate-600">
                  <img
                    src={persona.avatarUrl}
                    alt={persona.name}
                    referrerPolicy="no-referrer"
                    className="h-full w-full object-cover"
                  />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="text-sm font-semibold text-slate-900 truncate">
                    {persona.name}
                  </div>
                  <div className="text-xs text-slate-500 truncate">
                    {persona.title}
                  </div>
                  <div className="mt-0.5 font-mono text-[11px] text-slate-600 truncate">
                    {persona.tenantId} · L{persona.clearanceLevel} · {persona.department}
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Subject Attribute Snapshot & Live Overrides */}
      <div className="mt-6 pt-5 border-t border-slate-100">
        <div className="flex items-center justify-between mb-3">
          <span className="text-xs font-medium text-slate-500">
            Subject Attributes
          </span>
          {isMutated && (
            <span className="text-[11px] font-medium text-amber-700">
              Override Active
            </span>
          )}
        </div>

        <dl className="space-y-2 text-xs">
          <div className="flex items-center justify-between gap-2">
            <dt className="text-slate-500">Tenant Scope</dt>
            <dd className="font-mono font-medium text-slate-900">
              {activePersona.tenantId}
            </dd>
          </div>
          <div className="flex items-center justify-between gap-2">
            <dt className="text-slate-500">Employment</dt>
            <dd className="font-mono font-medium text-slate-900">
              {activePersona.employmentType}
            </dd>
          </div>
          <div className="flex items-center justify-between gap-2">
            <dt className="text-slate-500">Allowed Regions</dt>
            <dd className="font-mono font-medium text-slate-900">
              {activePersona.allowedRegions.join(', ')}
            </dd>
          </div>
        </dl>

        {/* Interactive Clearance & MFA controls */}
        <div className="mt-4 space-y-3">
          <div>
            <div className="flex items-center justify-between text-xs mb-1.5">
              <span className="text-slate-600">Clearance Level</span>
              <span className="font-mono font-semibold text-slate-900 tabular-nums">
                Level {clearanceOverride}
              </span>
            </div>
            <div className="grid grid-cols-4 gap-1 rounded-md bg-slate-100 p-1">
              {([1, 2, 3, 4] as ClearanceLevel[]).map((lvl) => (
                <button
                  key={lvl}
                  type="button"
                  onClick={() => onChangeClearance(lvl)}
                  className={`py-1.5 text-xs font-mono font-medium rounded transition-colors ${
                    clearanceOverride === lvl
                      ? 'bg-white text-slate-950 shadow-xs'
                      : 'text-slate-600 hover:text-slate-950'
                  }`}
                >
                  L{lvl}
                </button>
              ))}
            </div>
          </div>

          <div className="flex items-center justify-between pt-1">
            <span className="text-xs text-slate-600">MFA Session Verified</span>
            <div className="flex items-center gap-1 rounded-md bg-slate-100 p-1">
              <button
                type="button"
                onClick={() => onChangeMfa(true)}
                className={`px-2.5 py-1 text-xs font-medium rounded transition-colors ${
                  mfaOverride
                    ? 'bg-white text-emerald-700 shadow-xs'
                    : 'text-slate-600 hover:text-slate-950'
                }`}
              >
                Verified
              </button>
              <button
                type="button"
                onClick={() => onChangeMfa(false)}
                className={`px-2.5 py-1 text-xs font-medium rounded transition-colors ${
                  !mfaOverride
                    ? 'bg-white text-red-700 shadow-xs'
                    : 'text-slate-600 hover:text-slate-950'
                }`}
              >
                Unverified
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Environment Attributes */}
      <div className="mt-6 pt-5 border-t border-slate-100 space-y-4">
        <div className="text-xs font-medium text-slate-500">
          Environment Posture
        </div>

        <div>
          <label className="block text-xs text-slate-600 mb-1.5">
            Network Zone
          </label>
          <div className="grid grid-cols-3 gap-1 rounded-md bg-slate-100 p-1">
            {NETWORK_OPTIONS.map((opt) => (
              <button
                key={opt.value}
                type="button"
                onClick={() =>
                  onChangeEnvironment({ ...environment, networkZone: opt.value })
                }
                className={`px-1.5 py-1.5 text-[11px] font-medium rounded transition-colors whitespace-nowrap truncate ${
                  environment.networkZone === opt.value
                    ? 'bg-white text-slate-950 shadow-xs'
                    : 'text-slate-600 hover:text-slate-950'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        <div>
          <label className="block text-xs text-slate-600 mb-1.5">
            Endpoint Trust
          </label>
          <div className="grid grid-cols-2 gap-1 rounded-md bg-slate-100 p-1">
            {DEVICE_OPTIONS.map((opt) => (
              <button
                key={opt.value}
                type="button"
                onClick={() =>
                  onChangeEnvironment({ ...environment, deviceTrust: opt.value })
                }
                className={`px-2 py-1.5 text-[11px] font-medium rounded transition-colors whitespace-nowrap truncate ${
                  environment.deviceTrust === opt.value
                    ? 'bg-white text-slate-950 shadow-xs'
                    : 'text-slate-600 hover:text-slate-950'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        <div>
          <div className="flex items-center justify-between text-xs mb-1.5">
            <label htmlFor="hour-utc-slider" className="text-slate-600">
              Request Time (UTC)
            </label>
            <span className="font-mono font-semibold text-slate-900 tabular-nums">
              {String(environment.hourUtc).padStart(2, '0')}:00 UTC
            </span>
          </div>
          <input
            id="hour-utc-slider"
            type="range"
            min={0}
            max={23}
            value={environment.hourUtc}
            onChange={(e) =>
              onChangeEnvironment({
                ...environment,
                hourUtc: Number(e.target.value),
              })
            }
            className="w-full accent-blue-700 cursor-pointer"
          />
          <div className="flex justify-between text-[11px] text-slate-400 font-mono tabular-nums mt-0.5">
            <span>00:00</span>
            <span>Business: 08–20</span>
            <span>23:00</span>
          </div>
        </div>

        <div>
          <label
            htmlFor="request-region-select"
            className="block text-xs text-slate-600 mb-1.5"
          >
            Client Request Region
          </label>
          <select
            id="request-region-select"
            value={environment.requestRegion}
            onChange={(e) =>
              onChangeEnvironment({
                ...environment,
                requestRegion: e.target.value as Exclude<RegionCode, 'global'>,
              })
            }
            className="w-full rounded-md border border-slate-200 bg-white px-3 py-2 font-mono text-xs text-slate-900 focus:border-blue-700 focus:outline-none"
          >
            {REGION_OPTIONS.map((reg) => (
              <option key={reg.value} value={reg.value}>
                {reg.label}
              </option>
            ))}
          </select>
        </div>
      </div>
    </aside>
  );
}
