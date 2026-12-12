import { useCallback, useEffect, useState } from 'react';
import type {
  AbacPolicy,
  ActionType,
  AuditLogEntry,
  ClearanceLevel,
  EnforcementResult,
  EnvironmentAttributes,
  PolicyCondition,
  ResourceAttributes,
  ScenarioTestCase,
  ScenarioTestResult,
  SubjectAttributes,
} from './abac/types';
import { AuditLogView } from './components/AuditLogView';
import { ContextSidebar } from './components/ContextSidebar';
import { PolicyEngineView } from './components/PolicyEngineView';
import { ScenarioSuiteView } from './components/ScenarioSuiteView';
import { SimulatorView } from './components/SimulatorView';
import { TopNav, type WorkspaceTab } from './components/TopNav';

const DEFAULT_ENVIRONMENT: EnvironmentAttributes = {
  networkZone: 'corporate-vpn',
  hourUtc: 14,
  deviceTrust: 'managed-compliant',
  requestRegion: 'us-east',
};

export default function App() {
  const [activeTab, setActiveTab] = useState<WorkspaceTab>('simulator');
  const [isBootstrapping, setIsBootstrapping] = useState(true);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);

  const [personas, setPersonas] = useState<SubjectAttributes[]>([]);
  const [resources, setResources] = useState<ResourceAttributes[]>([]);
  const [policies, setPolicies] = useState<AbacPolicy[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLogEntry[]>([]);
  const [scenarios, setScenarios] = useState<ScenarioTestCase[]>([]);
  const [scenarioResults, setScenarioResults] = useState<ScenarioTestResult[]>([]);

  // Active request builder state
  const [selectedPersonaId, setSelectedPersonaId] = useState('maya-lin');
  const [mfaOverride, setMfaOverride] = useState(true);
  const [clearanceOverride, setClearanceOverride] = useState<ClearanceLevel>(3);
  const [environment, setEnvironment] =
    useState<EnvironmentAttributes>(DEFAULT_ENVIRONMENT);
  const [selectedResourceId, setSelectedResourceId] = useState(
    'tenant_revenue_ledger'
  );
  const [selectedAction, setSelectedAction] = useState<ActionType>('read');

  const [enforcement, setEnforcement] = useState<EnforcementResult | null>(null);
  const [httpStatus, setHttpStatus] = useState<number | null>(null);
  const [isQueryLoading, setIsQueryLoading] = useState(false);
  const [isRunningSuite, setIsRunningSuite] = useState(false);

  const executeQuery = useCallback(
    async (params?: {
      personaId?: string;
      resourceId?: string;
      action?: ActionType;
      env?: EnvironmentAttributes;
      mfa?: boolean;
      clearance?: ClearanceLevel;
    }) => {
      const pid = params?.personaId ?? selectedPersonaId;
      const rid = params?.resourceId ?? selectedResourceId;
      const act = params?.action ?? selectedAction;
      const env = params?.env ?? environment;
      const mfa = params?.mfa ?? mfaOverride;
      const clearance = params?.clearance ?? clearanceOverride;

      setIsQueryLoading(true);
      setErrorBanner(null);
      try {
        const res = await fetch('/api/data/query', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            personaId: pid,
            resourceId: rid,
            action: act,
            environment: env,
            subjectOverrides: {
              mfaVerified: mfa,
              clearanceLevel: clearance,
            },
          }),
        });

        const payload = (await res.json()) as {
          httpStatus?: number;
          result?: EnforcementResult;
          auditEntry?: AuditLogEntry;
          error?: string;
        };

        if (!payload.result) {
          setErrorBanner(payload.error ?? 'Failed to evaluate access request.');
          return;
        }

        setHttpStatus(res.status);
        setEnforcement(payload.result);
        if (payload.auditEntry) {
          setAuditLogs((prev) => [payload.auditEntry!, ...prev].slice(0, 250));
        }
      } catch {
        setErrorBanner('Network error communicating with the ABAC Policy Server.');
      } finally {
        setIsQueryLoading(false);
      }
    },
    [
      selectedPersonaId,
      selectedResourceId,
      selectedAction,
      environment,
      mfaOverride,
      clearanceOverride,
    ]
  );

  useEffect(() => {
    let active = true;
    async function loadBootstrap() {
      try {
        const res = await fetch('/api/bootstrap');
        if (!res.ok) throw new Error('Bootstrap failed');
        const data = (await res.json()) as {
          personas: SubjectAttributes[];
          resources: ResourceAttributes[];
          policies: AbacPolicy[];
          auditLogs: AuditLogEntry[];
          scenarios: ScenarioTestCase[];
        };
        if (!active) return;

        setPersonas(data.personas);
        setResources(data.resources);
        setPolicies(data.policies);
        setAuditLogs(data.auditLogs);
        setScenarios(data.scenarios);

        const initialPersona = data.personas[0];
        if (initialPersona) {
          setSelectedPersonaId(initialPersona.id);
          setMfaOverride(initialPersona.mfaVerified);
          setClearanceOverride(initialPersona.clearanceLevel);
        }
        setIsBootstrapping(false);

        // Execute initial query so the simulator populates immediately
        const qRes = await fetch('/api/data/query', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            personaId: initialPersona?.id ?? 'maya-lin',
            resourceId: 'tenant_revenue_ledger',
            action: 'read',
            environment: DEFAULT_ENVIRONMENT,
          }),
        });
        const qPayload = (await qRes.json()) as {
          result?: EnforcementResult;
          auditEntry?: AuditLogEntry;
        };
        if (active && qPayload.result) {
          setHttpStatus(qRes.status);
          setEnforcement(qPayload.result);
          if (qPayload.auditEntry) {
            setAuditLogs((prev) => [qPayload.auditEntry!, ...prev]);
          }
        }
      } catch {
        if (active) {
          setErrorBanner('Unable to load ABAC workspace configuration.');
          setIsBootstrapping(false);
        }
      }
    }
    void loadBootstrap();
    return () => {
      active = false;
    };
  }, []);

  const handleSelectPersona = (id: string) => {
    const persona = personas.find((p) => p.id === id);
    if (!persona) return;
    setSelectedPersonaId(id);
    setMfaOverride(persona.mfaVerified);
    setClearanceOverride(persona.clearanceLevel);
    void executeQuery({
      personaId: id,
      mfa: persona.mfaVerified,
      clearance: persona.clearanceLevel,
    });
  };

  const handleChangeMfa = (val: boolean) => {
    setMfaOverride(val);
    void executeQuery({ mfa: val });
  };

  const handleChangeClearance = (val: ClearanceLevel) => {
    setClearanceOverride(val);
    void executeQuery({ clearance: val });
  };

  const handleChangeEnvironment = (env: EnvironmentAttributes) => {
    setEnvironment(env);
    void executeQuery({ env });
  };

  const handleSelectResource = (id: string) => {
    setSelectedResourceId(id);
    void executeQuery({ resourceId: id });
  };

  const handleSelectAction = (action: ActionType) => {
    setSelectedAction(action);
    void executeQuery({ action });
  };

  const handleResetContext = () => {
    const persona = personas.find((p) => p.id === selectedPersonaId);
    const mfa = persona?.mfaVerified ?? true;
    const clearance = persona?.clearanceLevel ?? 3;
    setMfaOverride(mfa);
    setClearanceOverride(clearance);
    setEnvironment(DEFAULT_ENVIRONMENT);
    void executeQuery({
      mfa,
      clearance,
      env: DEFAULT_ENVIRONMENT,
    });
  };

  const handleRunSuite = async () => {
    setIsRunningSuite(true);
    setErrorBanner(null);
    try {
      const res = await fetch('/api/scenarios/run', { method: 'POST' });
      const data = (await res.json()) as {
        results: ScenarioTestResult[];
        auditLogs: AuditLogEntry[];
      };
      setScenarioResults(data.results);
      setAuditLogs(data.auditLogs);
      setActiveTab('scenarios');
    } catch {
      setErrorBanner('Failed to execute verification scenario suite.');
    } finally {
      setIsRunningSuite(false);
    }
  };

  const handleLoadScenarioInSimulator = (scn: ScenarioTestCase) => {
    const persona = personas.find((p) => p.id === scn.personaId);
    const mfa = scn.subjectOverrides?.mfaVerified ?? persona?.mfaVerified ?? true;
    const clearance =
      scn.subjectOverrides?.clearanceLevel ?? persona?.clearanceLevel ?? 1;

    setSelectedPersonaId(scn.personaId);
    setMfaOverride(mfa);
    setClearanceOverride(clearance);
    setEnvironment(scn.environment);
    setSelectedResourceId(scn.resourceId);
    setSelectedAction(scn.action);
    setActiveTab('simulator');

    void executeQuery({
      personaId: scn.personaId,
      resourceId: scn.resourceId,
      action: scn.action,
      env: scn.environment,
      mfa,
      clearance,
    });
  };

  const handleTogglePolicy = async (id: string, enabled: boolean) => {
    const res = await fetch(`/api/policies/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ enabled }),
    });
    if (res.ok) {
      const data = (await res.json()) as { policies: AbacPolicy[] };
      setPolicies(data.policies);
      void executeQuery();
    }
  };

  const handleCreatePolicy = async (payload: {
    name: string;
    description: string;
    effect: 'ALLOW' | 'DENY';
    priority: number;
    conditions: PolicyCondition[];
    obligations?: { scopeRowsToSubjectTenant?: boolean; maskPiiColumns?: boolean };
  }) => {
    const res = await fetch('/api/policies', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    if (res.ok) {
      const data = (await res.json()) as { policies: AbacPolicy[] };
      setPolicies(data.policies);
      void executeQuery();
    }
  };

  const handleResetPolicies = async () => {
    const res = await fetch('/api/policies/reset', { method: 'POST' });
    if (res.ok) {
      const data = (await res.json()) as { policies: AbacPolicy[] };
      setPolicies(data.policies);
      void executeQuery();
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <TopNav
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        onRunSuite={() => void handleRunSuite()}
        isRunningSuite={isRunningSuite}
      />

      {errorBanner && (
        <div className="mx-auto max-w-[1440px] px-6 pt-4">
          <div className="rounded-md border border-red-200 bg-red-50 px-4 py-2.5 text-xs font-medium text-red-800">
            {errorBanner}
          </div>
        </div>
      )}

      <div className="mx-auto flex max-w-[1440px] flex-col lg:flex-row">
        <ContextSidebar
          personas={personas}
          selectedPersonaId={selectedPersonaId}
          onSelectPersona={handleSelectPersona}
          mfaOverride={mfaOverride}
          onChangeMfa={handleChangeMfa}
          clearanceOverride={clearanceOverride}
          onChangeClearance={handleChangeClearance}
          environment={environment}
          onChangeEnvironment={handleChangeEnvironment}
          onResetContext={handleResetContext}
        />

        <main className="min-w-0 flex-1 p-6">
          {isBootstrapping ? (
            <div className="space-y-4">
              <div className="h-32 rounded-lg border border-slate-200 bg-white animate-pulse" />
              <div className="h-64 rounded-lg border border-slate-200 bg-white animate-pulse" />
            </div>
          ) : (
            <>
              {activeTab === 'simulator' && (
                <SimulatorView
                  resources={resources}
                  selectedResourceId={selectedResourceId}
                  onSelectResource={handleSelectResource}
                  selectedAction={selectedAction}
                  onSelectAction={handleSelectAction}
                  enforcement={enforcement}
                  httpStatus={httpStatus}
                  isLoading={isQueryLoading}
                  onExecuteQuery={() => void executeQuery()}
                />
              )}
              {activeTab === 'policies' && (
                <PolicyEngineView
                  policies={policies}
                  onTogglePolicy={handleTogglePolicy}
                  onCreatePolicy={handleCreatePolicy}
                  onResetPolicies={handleResetPolicies}
                />
              )}
              {activeTab === 'scenarios' && (
                <ScenarioSuiteView
                  scenarios={scenarios}
                  results={scenarioResults}
                  isRunning={isRunningSuite}
                  onRunSuite={() => void handleRunSuite()}
                  onLoadScenarioInSimulator={handleLoadScenarioInSimulator}
                />
              )}
              {activeTab === 'audit' && <AuditLogView auditLogs={auditLogs} />}
            </>
          )}
        </main>
      </div>
    </div>
  );
}
