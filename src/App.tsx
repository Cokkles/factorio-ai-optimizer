import { useEffect, useMemo, useRef, useState } from "react";
import { calculatePlan, MAX_TARGET_RATE_PER_MINUTE } from "./core/calculator.ts";
import { defaultRequest, profiles } from "./core/data.ts";
import type { PlanRequest, PlayerPreferences, SavedPlanSummary } from "./core/types.ts";
import { CompanionPanel } from "./components/CompanionPanel.tsx";
import { BlueprintWorkspace } from "./components/BlueprintWorkspace.tsx";
import { FactoryVision } from "./components/FactoryVision.tsx";
import { TelemetryLink } from "./components/TelemetryLink.tsx";
import { LiveCompanion, type CaptureDeliveryState, type LiveCaptureEnvelope } from "./components/LiveCompanion.tsx";
import { ContextBar, type InterfaceDensity, type InterfaceScale } from "./components/ContextBar.tsx";
import { Knowledge } from "./components/Knowledge.tsx";
import { Planner, type PlannerMode } from "./components/Planner.tsx";
import { SavedPlans } from "./components/SavedPlans.tsx";
import { Sidebar, type ViewId } from "./components/Sidebar.tsx";
import { deletePlan, listSavedPlans, savePlan } from "./storage/plans.ts";
import { loadPlayerPreferences, savePlayerPreferences } from "./storage/preferences.ts";
import { parseCaptureRequest } from "./core/live-session.ts";
import { acknowledgeNativeCapture, nativeTelemetryAvailable, readNativeCaptureBundle, readNativeCaptureRequest } from "./integrations/telemetry.ts";
import { looksLikeBlueprintInput } from "./core/blueprint-codec.ts";
import type { BlueprintProjectRecord } from "./core/blueprint-workspace.ts";

const handledCaptureKey = "factorio-ai-companion.capture.last-accepted.v1";
const interfaceScaleKey = "factorio-ai-optimizer.interface-scale.v1";
const plannerModeKey = "factorio-ai-companion.planner-mode.v1";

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
  const [plannerMode, setPlannerMode] = useState<PlannerMode>(() => localStorage.getItem(plannerModeKey) === "ask" ? "ask" : "quick");
  const [density, setDensity] = useState<InterfaceDensity>(() => localStorage.getItem("factorio-ai-optimizer.interface-density.v1") === "compact" ? "compact" : "comfortable");
  const [uiScale, setUiScale] = useState<InterfaceScale>(() => {
    const saved = Number(localStorage.getItem(interfaceScaleKey));
    return ([90, 100, 110, 125] as InterfaceScale[]).includes(saved as InterfaceScale) ? saved as InterfaceScale : 110;
  });
  const [liveCapture, setLiveCapture] = useState<LiveCaptureEnvelope | null>(null);
  const [captureDelivery, setCaptureDelivery] = useState<CaptureDeliveryState>({ state: "idle", requestId: null, detail: "Waiting for an explicit in-game capture request.", attempts: 0 });
  const [pendingBlueprintImport, setPendingBlueprintImport] = useState<{ id: string; text: string } | null>(null);
  const [pendingBlueprintProject, setPendingBlueprintProject] = useState<BlueprintProjectRecord | null>(null);
  const [workspaceDirty, setWorkspaceDirty] = useState(false);
  const lastCaptureRequest = useRef(localStorage.getItem(handledCaptureKey) ?? "");
  const pendingCaptureRequest = useRef("");
  const bundledCaptureRequest = useRef("");
  const captureAttempts = useRef(0);
  const pollingCapture = useRef(false);
  const lastValidPlan = useRef(calculatePlan(defaultRequest));

  useEffect(() => { listSavedPlans().then(setSavedPlans).catch((reason) => setOperationError(String(reason))); }, []);
  useEffect(() => { document.documentElement.style.fontSize = `${uiScale}%`; }, [uiScale]);
  useEffect(() => {
    if (!nativeTelemetryAvailable()) return;
    let active = true;
    const poll = async () => {
      if (pollingCapture.current) return;
      pollingCapture.current = true;
      try {
        const requestFile = await readNativeCaptureRequest();
        const request = parseCaptureRequest(requestFile.requestContents);
        if (!active || lastCaptureRequest.current === request.requestId || bundledCaptureRequest.current === request.requestId) return;
        if (pendingCaptureRequest.current !== request.requestId) {
          pendingCaptureRequest.current = request.requestId;
          captureAttempts.current = 0;
          setLiveCapture(null);
          setView("live");
        }
        captureAttempts.current += 1;
        setCaptureDelivery({ state: "waiting", requestId: request.requestId, detail: "Capture request received. Waiting for Factorio to finish the unique PNG…", attempts: captureAttempts.current });
        const bundle = await readNativeCaptureBundle();
        const bundledRequest = parseCaptureRequest(bundle.requestContents);
        if (bundledRequest.requestId !== request.requestId) throw new Error("A newer capture request arrived while the previous PNG was being read; retrying the current request.");
        bundledCaptureRequest.current = request.requestId;
        setLiveCapture({ request: bundledRequest, bundle });
        setCaptureDelivery({ state: "processing", requestId: request.requestId, detail: "PNG received. Validating the exact embedded telemetry and retaining evidence…", attempts: captureAttempts.current });
        setView("live");
      } catch (reason) {
        if (pendingCaptureRequest.current && active) {
          const message = reason instanceof Error ? reason.message : String(reason);
          setCaptureDelivery({ state: captureAttempts.current >= 20 ? "failed" : "waiting", requestId: pendingCaptureRequest.current, detail: message, attempts: captureAttempts.current });
        }
      } finally { pollingCapture.current = false; }
    };
    void poll();
    const timer = window.setInterval(() => void poll(), 1_000);
    return () => { active = false; window.clearInterval(timer); };
  }, []);
  useEffect(() => {
    const onPaste = (event: ClipboardEvent) => {
      const text = event.clipboardData?.getData("text/plain") ?? "";
      if (!looksLikeBlueprintInput(text)) return;
      event.preventDefault();
      setPendingBlueprintImport({ id: crypto.randomUUID(), text });
      setView("workspace");
    };
    window.addEventListener("paste", onPaste, { capture: true });
    return () => window.removeEventListener("paste", onPaste, { capture: true });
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
  function handleScale(next: InterfaceScale) { localStorage.setItem(interfaceScaleKey, String(next)); setUiScale(next); }
  function handlePlannerMode(next: PlannerMode) { localStorage.setItem(plannerModeKey, next); setPlannerMode(next); }
  async function acceptCapture(capture: LiveCaptureEnvelope) {
    bundledCaptureRequest.current = capture.request.requestId;
    try {
      const acknowledgement = await acknowledgeNativeCapture(capture.request.requestId, capture.request.capture.path);
      lastCaptureRequest.current = capture.request.requestId;
      localStorage.setItem(handledCaptureKey, capture.request.requestId);
      setCaptureDelivery({ state: "delivered", requestId: capture.request.requestId, detail: acknowledgement.screenshotRemoved ? "Capture retained and acknowledged; the temporary PNG was removed." : "Capture retained and acknowledged.", attempts: captureAttempts.current });
    } catch (reason) {
      setCaptureDelivery({ state: "failed", requestId: capture.request.requestId, detail: `Capture retained, but acknowledgement/cleanup failed and will be retried after restart: ${reason instanceof Error ? reason.message : String(reason)}`, attempts: captureAttempts.current });
    }
  }
  function failCapture(capture: LiveCaptureEnvelope, message: string) {
    setCaptureDelivery({ state: "failed", requestId: capture.request.requestId, detail: message, attempts: captureAttempts.current });
  }
  function changeView(next: ViewId) {
    if (view === "workspace" && next !== "workspace" && workspaceDirty && !window.confirm("Leave Blueprint Workspace? Your recovery draft is safe and will reopen when you return.")) return;
    setView(next);
  }

  const visibleError = operationError || planState.error;
  const hasRightRail = view === "planner" && plannerMode === "ask";
  return <div className={`app-shell density-${density} ${!hasRightRail ? "without-companion" : ""}`}>
    <Sidebar active={view} onChange={changeView} />
    <div className="content-column">
      <ContextBar profileId={request.profileId} density={density} uiScale={uiScale} onDensityChange={handleDensity} onScaleChange={handleScale} />
      <main className="workspace">{visibleError && <div className="error-banner" role="alert">{visibleError}</div>}{view === "planner" && <Planner request={request} plan={planResult} mode={plannerMode} onModeChange={handlePlannerMode} onRequestChange={changeRequest} onSave={handleSave} onOpenWorkspace={() => changeView("workspace")} />}{view === "workspace" && <BlueprintWorkspace initialProfileId={request.profileId} pendingImport={pendingBlueprintImport} onPendingImportHandled={(id) => setPendingBlueprintImport((current) => current?.id === id ? null : current)} pendingProject={pendingBlueprintProject} onPendingProjectHandled={(id) => setPendingBlueprintProject((current) => current?.id === id ? null : current)} latestCaptureImage={liveCapture ? `data:image/png;base64,${liveCapture.bundle.screenshotBase64}` : null} onDirtyChange={setWorkspaceDirty} />}{view === "live" && <LiveCompanion capture={liveCapture} delivery={captureDelivery} onCaptureAccepted={(capture) => void acceptCapture(capture)} onCaptureFailed={failCapture} onOpenWorkspace={() => setView("workspace")} onOpenVision={() => setView("vision")} />}{view === "vision" && <FactoryVision />}{view === "telemetry" && <TelemetryLink />}{view === "saved" && <SavedPlans plans={savedPlans} onLoadPlan={(saved) => { changeRequest(saved.request); setView("planner"); }} onDeletePlan={handleDelete} onLoadBlueprint={(saved) => { setPendingBlueprintProject(saved); setView("workspace"); }} />}{view === "knowledge" && <Knowledge />}</main>
    </div>
    {hasRightRail && <CompanionPanel plan={planResult} preferences={preferences} onRequestChange={changeRequest} onPreferencesChange={handlePreferences} />}
  </div>;
}
