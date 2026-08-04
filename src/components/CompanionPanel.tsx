import { useMemo, useState } from "react";
import { explainPlan } from "../core/calculator.ts";
import type { PlanRequest, ProductionPlan } from "../core/types.ts";

export function CompanionPanel({ plan, onRequestChange }: { plan: ProductionPlan; onRequestChange: (request: PlanRequest) => void }) {
  const insights = useMemo(() => explainPlan(plan), [plan]);
  const [message, setMessage] = useState("");

  function addMargin() {
    onRequestChange({ ...plan.request, surplusPercent: 20 });
    setMessage("Applied a 20% expansion margin and recalculated the dependency chain.");
  }

  function fitBelt() {
    const busiest = [...plan.allRequirements].filter((item) => item.beltsRequired !== null).sort((a, b) => (b.beltsRequired ?? 0) - (a.beltsRequired ?? 0))[0];
    if (!busiest?.beltsRequired || busiest.beltsRequired <= 1) {
      setMessage("Every current solid flow already fits within one selected belt.");
      return;
    }
    onRequestChange({ ...plan.request, targetRatePerMinute: Math.max(0.01, plan.request.targetRatePerMinute / busiest.beltsRequired), surplusPercent: 0 });
    setMessage(`Reduced the target so ${busiest.itemName} fits on one ${plan.beltName.toLowerCase()}.`);
  }

  return (
    <aside className="companion-panel">
      <div className="companion-header"><div className="companion-orb"><span /></div><div><span className="eyebrow">DETERMINISTIC ADVISOR</span><h2>Companion</h2></div><span className="beta-chip">PREVIEW</span></div>
      <div className="companion-context"><span>Analyzing</span><strong>{plan.targetItemName}</strong><small>{plan.nodes.length} production steps in context</small></div>
      <div className="insight-list">{insights.map((insight) => <p key={insight}>{insight}</p>)}</div>
      <div className="advisor-actions"><button onClick={addMargin}>Add 20% margin</button><button onClick={fitBelt}>Fit busiest flow to one belt</button></div>
      {message && <p className="advisor-message">{message}</p>}
      <div className="confidence-card"><span className="status-dot" /><div><strong>Calculated, not inferred</strong><small>All values come from the selected data profile and deterministic math.</small></div></div>
    </aside>
  );
}
