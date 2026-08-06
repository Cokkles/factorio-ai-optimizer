import { useMemo, useState } from "react";
import { analyzeBlueprint } from "../core/blueprint-analyzer.ts";
import { encodeBlueprint } from "../core/blueprint-codec.ts";
import { SAMPLE_CIRCUIT_BLUEPRINT } from "../core/blueprint-fixtures.ts";
import type { BlueprintAnalysisReport, BlueprintDiagnosticSeverity } from "../core/blueprint-types.ts";
import { profiles } from "../core/data.ts";

const severityOrder: Record<BlueprintDiagnosticSeverity, number> = { error: 0, warning: 1, info: 2 };

function formatCount(value: number): string {
  return Number.isInteger(value) ? value.toLocaleString() : value.toLocaleString(undefined, { maximumFractionDigits: 3 });
}

export function BlueprintAnalyzer({ initialProfileId }: { initialProfileId: string }) {
  const [draft, setDraft] = useState("");
  const [profileId, setProfileId] = useState(initialProfileId);
  const [report, setReport] = useState<BlueprintAnalysisReport | null>(null);
  const [error, setError] = useState("");
  const [activePath, setActivePath] = useState("");
  const [copyStatus, setCopyStatus] = useState("");
  const activeSection = useMemo(() => report?.sections.find((section) => section.path === activePath) ?? report?.sections[0] ?? null, [activePath, report]);

  function analyze(value = draft, selectedProfile = profileId) {
    setCopyStatus("");
    try {
      const next = analyzeBlueprint(value, selectedProfile);
      setReport(next);
      setActivePath(next.sections[0]?.path ?? "");
      setError("");
    }
    catch (reason) {
      setError(reason instanceof Error ? reason.message : String(reason));
    }
  }

  function loadSample() {
    const sample = encodeBlueprint(SAMPLE_CIRCUIT_BLUEPRINT);
    setDraft(sample);
    analyze(sample, profileId);
  }

  async function copyRoundTrip() {
    if (!report) return;
    try { await navigator.clipboard.writeText(report.roundTrip.encodedString); setCopyStatus("Copied round-trip string."); }
    catch { setCopyStatus("Clipboard access was blocked. Select and copy from the export field below."); }
  }

  return <div className="blueprint-workspace">
    <header className="page-header">
      <div><span className="eyebrow">PHASE 4 · BLUEPRINT INTELLIGENCE</span><h1>Blueprint analyzer</h1><p>Decode a Factorio 2.x exchange string or raw blueprint JSON, inspect its structure, and validate a semantics-preserving round trip without modifying the original.</p></div>
    </header>

    <section className="content-card blueprint-import-card">
      <div className="card-heading"><div><span className="eyebrow">LOCAL IMPORT</span><h2>Paste a blueprint, book, or planner</h2></div><span className="profile-chip">No upload</span></div>
      <label>Analysis profile<select value={profileId} onChange={(event) => setProfileId(event.target.value)}>{Object.values(profiles).map((profile) => <option key={profile.id} value={profile.id}>{profile.name}</option>)}</select></label>
      <label>Blueprint exchange string or JSON<textarea rows={7} value={draft} spellCheck={false} onChange={(event) => setDraft(event.target.value)} placeholder="Paste a string beginning with 0, or Factorio 2.x blueprint JSON…" /></label>
      <div className="blueprint-actions"><button className="save-button" type="button" onClick={() => analyze()}>Analyze blueprint</button><button className="secondary-button" type="button" onClick={loadSample}>Load safe test fixture</button><button className="secondary-button" type="button" onClick={() => { setDraft(""); setError(""); }}>Clear input</button></div>
      {error && <div className="inline-error" role="alert"><strong>Import rejected</strong><span>{error}</span><small>{report ? "The last successful analysis remains available below." : "No blueprint state was changed."}</small></div>}
    </section>

    {!report && <section className="content-card empty-state"><strong>No blueprint analyzed yet.</strong><p>Use your own export or load the included sanitized fixture to exercise Phase 4 safely.</p></section>}

    {report && <>
      <section className="blueprint-result-heading content-card">
        <div><span className="eyebrow">{report.rootKind.replaceAll("_", " ")}</span><h2>{report.label}</h2><p>{report.purpose}</p></div>
        <div className={`roundtrip-badge ${report.roundTrip.semanticallyEquivalent ? "pass" : "fail"}`}><strong>{report.roundTrip.semanticallyEquivalent ? "Semantic round trip passed" : "Round trip failed"}</strong><small>{report.id} · Factorio {report.version.display}</small></div>
      </section>

      <section className="metric-grid blueprint-metrics">
        <article><span>Blueprints</span><strong>{report.blueprintCount}</strong><small>{report.bookCount} book container(s)</small></article>
        <article><span>Entities</span><strong>{formatCount(report.totalEntities)}</strong><small>{report.totalTiles} construction tile(s)</small></article>
        <article><span>Schedules</span><strong>{report.totalSchedules}</strong><small>{report.plannerCount} planner(s)</small></article>
        <article><span>Diagnostics</span><strong>{report.diagnostics.length}</strong><small>{report.diagnostics.filter((entry) => entry.severity === "error").length} error(s)</small></article>
      </section>

      {report.sections.length > 1 && <section className="content-card"><label>Blueprint section<select value={activeSection?.path ?? ""} onChange={(event) => setActivePath(event.target.value)}>{report.sections.map((section) => <option key={section.path} value={section.path}>{section.label} · {section.entityCount} entities</option>)}</select></label></section>}

      {activeSection && <>
        <section className="content-card">
          <div className="card-heading"><div><span className="eyebrow">BUILD LIST</span><h2>Bill of materials</h2></div><span className="profile-chip">{activeSection.billOfMaterials.length} item groups</span></div>
          <div className="table-scroll"><table><thead><tr><th>Item</th><th>Kind</th><th>Evidence</th><th>Count</th></tr></thead><tbody>{activeSection.billOfMaterials.map((entry) => <tr key={`${entry.kind}:${entry.itemId}`}><td><strong>{entry.displayName}</strong><small>{entry.itemId}</small></td><td>{entry.kind}</td><td>{entry.confidence}</td><td className="accent-number">{formatCount(entry.count)}</td></tr>)}</tbody></table></div>
        </section>

        <div className="blueprint-two-column">
          <section className="content-card">
            <div className="card-heading"><div><span className="eyebrow">ENTITY GRAPH</span><h2>Structure</h2></div></div>
            <ul className="blueprint-stat-list">{Object.entries(activeSection.categoryCounts).filter(([, count]) => count > 0).map(([category, count]) => <li key={category}><span>{category}</span><strong>{count}</strong></li>)}<li><span>Explicit wire edges</span><strong>{activeSection.graph.edges.length}</strong></li>{activeSection.bounds && <li><span>Center bounds</span><strong>{formatCount(activeSection.bounds.maxX - activeSection.bounds.minX)} × {formatCount(activeSection.bounds.maxY - activeSection.bounds.minY)}</strong></li>}</ul>
          </section>
          <section className="content-card">
            <div className="card-heading"><div><span className="eyebrow">PRODUCTION</span><h2>Configured recipes</h2></div></div>
            {activeSection.productionEstimates.length ? <ul className="production-estimate-list">{activeSection.productionEstimates.map((estimate) => <li key={`${estimate.machineId}:${estimate.recipeId}`}><strong>{estimate.recipeId}</strong><span>{estimate.machineCount} × {estimate.machineId}</span><small>{formatCount(estimate.unmodifiedCapacityPerMinute)}/min unmodified profile capacity</small></li>)}</ul> : <p className="muted-copy">No selected-profile production estimate is available for this section.</p>}
          </section>
        </div>
      </>}

      <section className="content-card">
        <div className="card-heading"><div><span className="eyebrow">STRUCTURAL REVIEW</span><h2>Diagnostics</h2></div></div>
        <div className="diagnostic-list">{[...report.diagnostics].sort((a, b) => severityOrder[a.severity] - severityOrder[b.severity]).map((entry, index) => <article className={entry.severity} key={`${entry.code}:${entry.blueprintPath}:${index}`}><span>{entry.severity}</span><div><strong>{entry.code}</strong><p>{entry.message}</p><small>{entry.blueprintPath}{entry.entityNumbers?.length ? ` · entities ${entry.entityNumbers.join(", ")}` : ""}</small></div></article>)}</div>
      </section>

      <section className="content-card">
        <div className="card-heading"><div><span className="eyebrow">ROUND-TRIP EXPORT</span><h2>Preserved blueprint string</h2></div><button className="save-button" type="button" onClick={copyRoundTrip}>Copy string</button></div>
        <textarea className="blueprint-export" rows={3} readOnly value={report.roundTrip.encodedString} aria-label="Round-trip blueprint string" />
        {copyStatus && <p className="advisor-message" role="status">{copyStatus}</p>}
        <ul className="assumption-list">{report.boundaries.map((boundary) => <li key={boundary}>{boundary}</li>)}</ul>
      </section>
    </>}
  </div>;
}
