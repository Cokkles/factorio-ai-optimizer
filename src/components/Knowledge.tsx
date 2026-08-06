export function Knowledge() {
  const rows = [
    ["Retrieved", "Version, recipe, machine, belt, and module values from the selected curated profile."],
    ["Calculated", "Rates, machine counts, raw demand, power, utilization, and belt requirements."],
    ["Observed", "Reserved for future screenshot or companion-mod evidence."],
    ["Inferred", "Reserved for future conclusions that are likely but not directly proven."],
    ["Unknown", "Anything outside the profile or current modeling boundary; never silently invented."]
  ];
  return <div><header className="page-header"><div><span className="eyebrow">TRUST MODEL</span><h1>Knowledge & evidence</h1><p>The companion must explain where a claim came from, not merely sound confident.</p></div></header><section className="content-card evidence-grid">{rows.map(([label, detail]) => <article key={label}><strong>{label}</strong><p>{detail}</p></article>)}</section><section className="content-card prose"><span className="eyebrow">CURRENT BOUNDARY</span><h2>What Phase 4 does not do</h2><p>Blueprint parsing and analysis are local and deterministic. The companion preserves unknown fields and identifies supported structural evidence, but it does not yet generate layouts, capture the game, read saves, inspect live telemetry, simulate complete belt/fluid/train behavior, or control player actions. Unsupported conclusions remain explicit boundaries instead of guesses.</p></section></div>;
}
