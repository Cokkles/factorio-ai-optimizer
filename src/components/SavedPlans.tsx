import { useMemo, useState } from "react";
import type { BlueprintProjectRecord } from "../core/blueprint-workspace.ts";
import type { SavedPlanSummary } from "../core/types.ts";
import { deleteBlueprintProject, listBlueprintProjects } from "../storage/blueprints.ts";

type LibraryTab = "blueprints" | "production";

export function SavedPlans({ plans, onLoadPlan, onDeletePlan, onLoadBlueprint }: {
  plans: SavedPlanSummary[];
  onLoadPlan: (plan: SavedPlanSummary) => void;
  onDeletePlan: (id: string) => void;
  onLoadBlueprint: (project: BlueprintProjectRecord) => void;
}) {
  const [tab, setTab] = useState<LibraryTab>("blueprints");
  const [blueprints, setBlueprints] = useState(() => listBlueprintProjects());
  const [query, setQuery] = useState("");
  const visibleBlueprints = useMemo(() => {
    const search = query.trim().toLowerCase();
    return blueprints.filter((project) => !search || `${project.name} ${project.tags.join(" ")} ${project.source}`.toLowerCase().includes(search));
  }, [blueprints, query]);

  function removeBlueprint(project: BlueprintProjectRecord) {
    if (!window.confirm(`Delete the saved blueprint "${project.name}"? Its active recovery draft is not deleted.`)) return;
    deleteBlueprintProject(project.id);
    setBlueprints(listBlueprintProjects());
  }

  return <div className="library-page">
    <header className="page-header"><div><span className="eyebrow">LOCAL PROJECT LIBRARY</span><h1>Library</h1><p>Blueprint projects and production plans live together and remain available without an AI or game connection.</p></div></header>
    <section className="content-card library-shell">
      <div className="library-tabs" role="tablist" aria-label="Library content">
        <button className={tab === "blueprints" ? "active" : ""} onClick={() => setTab("blueprints")}>Blueprints <span>{blueprints.length}</span></button>
        <button className={tab === "production" ? "active" : ""} onClick={() => setTab("production")}>Production plans <span>{plans.length}</span></button>
      </div>
      {tab === "blueprints" && <>
        <label className="library-search">Find a blueprint<input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search name, tag, or source" /></label>
        {visibleBlueprints.length === 0 ? <div className="empty-state"><strong>{blueprints.length ? "No blueprints match that search." : "No named blueprints yet."}</strong><p>Use Save in Blueprint Workspace. The project will appear here immediately.</p></div> : <div className="library-project-grid">{visibleBlueprints.map((project) => <article key={project.id} className={project.favorite ? "favorite" : ""}>
          <button className="library-project-open" onClick={() => onLoadBlueprint(project)}><strong>{project.name}</strong><span>{project.document.blueprint?.entities?.length ?? 0} entities · {new Date(project.updatedAt).toLocaleString()}</span></button>
          <div className="library-project-tags">{project.tags.length ? project.tags.map((tag) => <span key={tag}>{tag}</span>) : <span>{project.source}</span>}{project.referenceLayer && <span>reference image</span>}</div>
          <div className="library-project-actions"><button onClick={() => onLoadBlueprint(project)}>Open in editor</button><button className="danger" onClick={() => removeBlueprint(project)}>Delete</button></div>
        </article>)}</div>}
      </>}
      {tab === "production" && (plans.length === 0 ? <div className="empty-state"><strong>No saved production plans yet.</strong><p>Return to the Production Planner and save a configuration you want to compare later.</p></div> : <ul className="saved-list">{plans.map((plan) => <li key={plan.id}><div><strong>{plan.name}</strong><span>{new Date(plan.createdAt).toLocaleString()}</span><small>{plan.request.targetRatePerMinute}/min · {plan.request.targetItemId.replaceAll("-", " ")}</small></div><div><button onClick={() => onLoadPlan(plan)}>Load</button><button className="danger" onClick={() => onDeletePlan(plan.id)}>Delete</button></div></li>)}</ul>)}
    </section>
  </div>;
}
