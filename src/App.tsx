import { useEffect, useMemo, useRef, useState } from "react";
import { calculatePlan, MAX_TARGET_RATE_PER_MINUTE } from "./core/calculator.ts";
import { defaultRequest, profiles } from "./core/data.ts";
import type { PlanRequest, PlayerPreferences, SavedPlanSummary } from "./core/types.ts";
import { CompanionPanel } from "./components/CompanionPanel.tsx";
import { BlueprintWorkspace } from "./components/BlueprintWorkspace.tsx";
import { FactoryVision } from "./components/FactoryVision.tsx";
import { TelemetryLink } from "./components/TelemetryLink.tsx";
import { LiveCompanion, type LiveCaptureEnvelope } from "./components/LiveCompanion.tsx";
import { ContextBar, type InterfaceDensity } from "./components/ContextBar.tsx";
import { Knowledge } from "./components/Knowledge.tsx";
import { Planner } from "./components/Planner.tsx";
import { RatioLab } from "./components/RatioLab.tsx";
import { SavedPlans } from "./components/SavedPlans.tsx";
import { Sidebar, type ViewId } from "./components/Sidebar.tsx";
import { deletePlan, listSavedPlans, savePlan } from "./storage/plans.ts";
import { loadPlayerPreferences, savePlayerPreferences } from "./storage/preferences.ts";
import { parseCaptureRequest } from "./core/live-session.ts";
import { nativeTelemetryAvailable, readNativeCaptureBundle, readNativeCaptureRequest } from "./integrations/telemetry.ts";

function normalizeRequest(next: PlanRequest): PlanRequest {
  const hydrated = { ...defaultRequest, ...next };
  const profile = profiles[hydrated.profileId] ?? profiles[defaultRequest.profileId]!;
  const numberInRange = (value: number, fallback: number, minimum: number, maximum: number, whole = false) =>
    Number.isFinite(value) && value >= minimum && value <= maximum && (!whole || Number.isInteger(value)) ? value : fallback;
  const beaconModuleId = profile.modules[hydrated.beaconModuleId]?.productivityBonus === 0 ? hydrated.beaconModuleId : "none";
  return {
    ...hydrated,
    profileId: profile.id,
    targetItemId: profile.recipes[hydrated.targetItemId] ? hydrated.targetItemId : Object.keys(profile.recipes)[0]!,
    targetRatePerMinute: numberInRange(hydrated.targetRatePerMinute, defaultRequest.targetRatePerMinute, Number.MIN_VALUE, MAX_TARGET_RATE_PER_MINUTE),
    surplusPercent: numberInRange(hydrated.surplusPercent, defaultRequest.surplusPercent, 0, 500),
    beltId: profile.belts[hydrated.beltId] ? hydrated.beltId : Object.keys(profile.belts)[0]!,
    assemblerId: profile.machines[hydrated.assemblerId]?.categories.includes("crafting") ? hydrated.assemblerId : profile.defaults.crafting,
    furnaceId: profile.machines[hydrated.furnaceId]?.categories.includes("smelting") ? hydrated.furnaceId : profile.defaults.smelting,
    moduleId: profile.modules[hydrated.moduleId] ? hydrated.moduleId : "none",
    moduleCount: numberInRange(hydrated.moduleCount, defaultRequest.moduleCount, 0, 100, true),
    beaconModuleId,
    beaconCount: beaconModuleId === "none" ? 0 : numberInRange(hydrated.beaconCount, defaultRequest.beaconCount, 0, 100, true),
    beaconModulesPerBeacon: numberInRange(hydrated.beaconModulesPerBeacon, defaultRequest.beaconModulesPerBeacon, 0, 2, true)
  };
}

export default function App() {
  const [view, setView] = useState<ViewId>("planner");
  const [request, setRequest] = useState<PlanRequest>(defaultRequest);
  const [savedPlans, setSavedPlans] = useState<SavedPlanSummary[]>([]);
  const [preferences, setPreferences] = useState<PlayerPreferences>(() => loadPlayerPreferences());
  const [operationError, setOperationError] = useState("");
  const [density, setDensity] = useState<InterfaceDensity>(() => localStorage.getItem("factorio-ai-optimizer.interface-density.v1") === "compact" ? "compact" : "comfortable");
  const [liveCapture, setLiveCapture] = useState<LiveCaptureEnvelope | null>(null);
  const lastCaptureRequest = useRef("");
  const lastValidPlan = useRef(calculatePlan(defaultRequest));

  useEffect(() => { listSavedPlans().then(setSavedPlans).catch((reason) => setOperationError(String(reason))); }, []);
  useEffect(() => {
    if (!nativeTelemetryAvailable()) return;
    let active = true;
    const poll = async () => {
      try {
        const requestFile = await readNativeCaptureRequest();
        const request = parseCaptureRequest(requestFile.requestContents);
        if (!active || lastCaptureRequest.current === request.requestId) return;
        const bundle = await readNativeCaptureBundle();
        const bundledRequest = parseCaptureRequest(bundle.requestContents);
        if (bundledRequest.requestId !== request.requestId) return;
        lastCaptureRequest.current = request.requestId;
        setLiveCapture({ request: bundledRequest, bundle });
        setView("live");
      } catch { /* No request is normal until the player presses the in-game button. */ }
    };
    void poll();
    const timer = window.setInterval(() => void poll(), 1_000);
    return () => { active = false; window.clearInterval(timer); };
  }, []);
  const planState = useMemo(() => {
    try {
      const plan = calculatePlan(request);
      lastValidPlan.current = plan;
      return { plan, error: "" };
    }
    catch (reason) { return { plan: lastValidPlan.current, error: reason instanceof Error ? reason.message : String(reason) }; }
  }, [request]);
  const planResult = planState.plan;

  function changeRequest(next: PlanRequest) { setOperationError(""); setRequest(normalizeRequest(next)); }
  async function handleSave() {
    const name = window.prompt("Name this production plan:", planResult ? `${planResult.targetItemName} · ${planResult.plannedRatePerMinute}/min` : "Factory plan");
    if (name === null) return;
    try { await savePlan(name, request); setSavedPlans(await listSavedPlans()); }
    catch (reason) { setOperationError(String(reason)); }
  }
  async function handleDelete(id: string) { await deletePlan(id); setSavedPlans(await listSavedPlans()); }
  function handlePreferences(next: PlayerPreferences) { setPreferences(savePlayerPreferences(next)); }
  function handleDensity(next: InterfaceDensity) { localStorage.setItem("factorio-ai-optimizer.interface-density.v1", next); setDensity(next); }

  const visibleError = operationError || planState.error;
  const hasRightRail = view === "planner";
  return <div className={`app-shell density-${density} ${!hasRightRail ? "without-companion" : ""}`}>
    <Sidebar active={view} onChange={setView} />
    <div className="content-column">
      <ContextBar profileId={request.profileId} density={density} onDensityChange={handleDensity} />
      <main className="workspace">{visibleError && <div className="error-banner" role="alert">{visibleError}</div>}{view === "planner" && <Planner request={request} plan={planResult} onRequestChange={changeRequest} onSave={handleSave} />}{view === "workspace" && <BlueprintWorkspace initialProfileId={request.profileId} />}{view === "live" && <LiveCompanion capture={liveCapture} onOpenWorkspace={() => setView("workspace")} onOpenVision={() => setView("vision")} />}{view === "vision" && <FactoryVision />}{view === "telemetry" && <TelemetryLink />}{view === "ratios" && <RatioLab profileId={request.profileId} />}{view === "saved" && <SavedPlans plans={savedPlans} onLoad={(saved) => { changeRequest(saved.request); setView("planner"); }} onDelete={handleDelete} />}{view === "knowledge" && <Knowledge />}</main>
    </div>
    {view === "planner" && <CompanionPanel plan={planResult} preferences={preferences} onRequestChange={changeRequest} onPreferencesChange={handlePreferences} />}
  </div>;
}
