import { useEffect, useMemo, useRef, useState } from "react";
import { calculatePlan } from "./core/calculator.ts";
import { defaultRequest, getProfile } from "./core/data.ts";
import type { PlanRequest, SavedPlanSummary } from "./core/types.ts";
import { CompanionPanel } from "./components/CompanionPanel.tsx";
import { Knowledge } from "./components/Knowledge.tsx";
import { Planner } from "./components/Planner.tsx";
import { RatioLab } from "./components/RatioLab.tsx";
import { SavedPlans } from "./components/SavedPlans.tsx";
import { Sidebar, type ViewId } from "./components/Sidebar.tsx";
import { deletePlan, listSavedPlans, savePlan } from "./storage/plans.ts";

function normalizeRequest(next: PlanRequest): PlanRequest {
  const hydrated = { ...defaultRequest, ...next };
  const profile = getProfile(hydrated.profileId);
  return {
    ...hydrated,
    targetItemId: profile.recipes[hydrated.targetItemId] ? hydrated.targetItemId : Object.keys(profile.recipes)[0]!,
    beltId: profile.belts[hydrated.beltId] ? hydrated.beltId : Object.keys(profile.belts)[0]!,
    assemblerId: profile.machines[hydrated.assemblerId] ? hydrated.assemblerId : profile.defaults.crafting,
    furnaceId: profile.machines[hydrated.furnaceId] ? hydrated.furnaceId : profile.defaults.smelting,
    moduleId: profile.modules[hydrated.moduleId] ? hydrated.moduleId : "none",
    beaconModuleId: profile.modules[hydrated.beaconModuleId] ? hydrated.beaconModuleId : "none"
  };
}

export default function App() {
  const [view, setView] = useState<ViewId>("planner");
  const [request, setRequest] = useState<PlanRequest>(defaultRequest);
  const [savedPlans, setSavedPlans] = useState<SavedPlanSummary[]>([]);
  const [operationError, setOperationError] = useState("");
  const lastValidPlan = useRef(calculatePlan(defaultRequest));

  useEffect(() => { listSavedPlans().then(setSavedPlans).catch((reason) => setOperationError(String(reason))); }, []);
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

  const visibleError = operationError || planState.error;
  return <div className="app-shell"><Sidebar active={view} onChange={setView} /><main className="workspace">{visibleError && <div className="error-banner" role="alert">{visibleError}</div>}{view === "planner" && <Planner request={request} plan={planResult} onRequestChange={changeRequest} onSave={handleSave} />}{view === "ratios" && <RatioLab profileId={request.profileId} />}{view === "saved" && <SavedPlans plans={savedPlans} onLoad={(saved) => { changeRequest(saved.request); setView("planner"); }} onDelete={handleDelete} />}{view === "knowledge" && <Knowledge />}</main>{view === "planner" && <CompanionPanel plan={planResult} onRequestChange={changeRequest} />}</div>;
}
