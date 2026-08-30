import { useMemo, useState, type FormEvent } from "react";
import { explainPlan } from "../core/calculator.ts";
import { parseCompanionRequest, type ConversationResult } from "../core/conversation.ts";
import { getProfile } from "../core/data.ts";
import type { PlanRequest, PlayerPreferences, ProductionPlan } from "../core/types.ts";

interface Turn {
  id: number;
  user: string;
  result: ConversationResult;
}

const sourceLabel = {
  user: "Observed",
  preference: "Retrieved",
  "current-plan": "Assumed",
  retrieved: "Retrieved"
};

export function CompanionPanel({
  plan,
  preferences,
  onRequestChange,
  onPreferencesChange
}: {
  plan: ProductionPlan;
  preferences: PlayerPreferences;
  onRequestChange: (request: PlanRequest) => void;
  onPreferencesChange: (preferences: PlayerPreferences) => void;
}) {
  const insights = useMemo(() => explainPlan(plan), [plan]);
  const [message, setMessage] = useState("");
  const [draft, setDraft] = useState("");
  const [turns, setTurns] = useState<Turn[]>([]);
  const profile = getProfile(plan.request.profileId);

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

  function ask(event: FormEvent) {
    event.preventDefault();
    const input = draft.trim();
    if (!input) return;
    const result = parseCompanionRequest(input, plan.request, preferences);
    setTurns((current) => [...current.slice(-2), { id: Date.now(), user: input, result }]);
    setDraft("");
    setMessage("");
    if (result.status === "ready" && result.request) onRequestChange(result.request);
  }

  function saveDefaults() {
    onPreferencesChange({
      profileId: plan.request.profileId,
      beltId: plan.request.beltId,
      assemblerId: plan.request.assemblerId,
      furnaceId: plan.request.furnaceId,
      surplusPercent: plan.request.surplusPercent,
      explanationDepth: preferences.explanationDepth ?? "detailed"
    });
    setMessage("Saved the current profile, belt, machines, and margin as editable defaults.");
  }

  const hasPreferences = Object.keys(preferences).some((key) => key !== "explanationDepth");

  return (
    <aside className="companion-panel">
      <div className="companion-header"><div className="companion-orb"><span /></div><div><span className="eyebrow">LOCAL INTENT PLANNER</span><h2>Ask Companion</h2></div><span className="beta-chip">LOCAL</span></div>

      <form className="ask-companion" onSubmit={ask}>
        <label htmlFor="companion-question">Ask Companion</label>
        <textarea id="companion-question" value={draft} onChange={(event) => setDraft(event.target.value)} placeholder="I need 60 engines per minute with red belts and 10% margin." rows={4} />
        <button type="submit" disabled={!draft.trim()}>Plan request</button>
        <small>Understands supported products, rates, belts, machines, margins, modules, beacons, and game profile.</small>
      </form>

      {turns.length > 0 && <div className="conversation-log" aria-live="polite">{turns.map((turn) => (
        <article className={`conversation-turn ${turn.result.status}`} key={turn.id}>
          <p className="player-message">“{turn.user}”</p>
          <p>{turn.result.response}</p>
          {turn.result.constraints.length > 0 && <ul>{turn.result.constraints.filter((item) => item.source !== "retrieved").map((item) => <li key={`${item.field}-${item.source}`}><span>{sourceLabel[item.source]}</span>{item.label}: {item.value}</li>)}</ul>}
          {turn.result.assumptions.length > 0 && preferences.explanationDepth !== "concise" && <details><summary>Assumptions</summary>{turn.result.assumptions.map((item) => <p key={item}>{item}</p>)}</details>}
        </article>
      ))}</div>}

      <div className="companion-context"><span>Calculated plan</span><strong>{plan.targetItemName}</strong><small>{plan.nodes.length} production steps · {plan.calculationKey}</small></div>
      <div className="insight-list">{insights.map((insight) => <p key={insight}>{insight}</p>)}</div>
      <div className="advisor-actions"><button onClick={addMargin}>Add 20% margin</button><button onClick={fitBelt}>Fit busiest flow to one belt</button></div>
      {message && <p className="advisor-message">{message}</p>}

      <section className="preference-card">
        <div><span className="eyebrow">PLAYER DEFAULTS</span><strong>{hasPreferences ? "Saved locally" : "Using current plan only"}</strong></div>
        {hasPreferences && <small>{profile.name} · {plan.beltName} · {preferences.surplusPercent ?? plan.request.surplusPercent}% margin</small>}
        <label>Explanation depth<select value={preferences.explanationDepth ?? "detailed"} onChange={(event) => onPreferencesChange({ ...preferences, explanationDepth: event.target.value as PlayerPreferences["explanationDepth"] })}><option value="detailed">Detailed</option><option value="concise">Concise</option></select></label>
        <div><button onClick={saveDefaults}>Save current as defaults</button><button className="secondary-button" onClick={() => onPreferencesChange({ explanationDepth: preferences.explanationDepth ?? "detailed" })}>Clear defaults</button></div>
      </section>

      <div className="confidence-card"><span className="status-dot" /><div><strong>Parsed locally, calculated deterministically</strong><small>Language selects structured constraints; versioned data and math produce the plan.</small></div></div>
    </aside>
  );
}
