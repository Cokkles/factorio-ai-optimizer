export function CompanionStatusRail() {
  return <aside className="companion-panel status-rail" aria-label="Companion status and future integrations">
    <section className="rail-section companion-identity"><div className="rail-heading"><span>COMPANION STATUS</span><b>⌃</b></div><div className="identity-row"><img src="/branding/companion-emblem.png" alt="Factorio AI Companion engineer emblem" /><div><strong>Companion online</strong><small><i /> Ready to generate locally</small></div></div></section>
    <section className="rail-section"><div className="rail-heading"><span>NOTIFICATIONS</span><b>2</b></div><div className="notification warning"><i /> <div><strong>Assumptions visible</strong><small>Review before in-game build</small></div></div><div className="notification success"><i /> <div><strong>Phase 4 validator</strong><small>Round-trip gate active</small></div></div></section>
    <section className="rail-section"><div className="rail-heading"><span>DATA SOURCES</span><b>⌃</b></div><ul className="source-list"><li><span>▧ Curated profile</span><strong>Current</strong></li><li><span>◇ Blueprint codec</span><strong>Verified</strong></li><li><span>⌁ Installed prototypes</span><em>Foundation</em></li></ul></section>
    <section className="rail-section future-rail"><div className="rail-heading"><span>SCREENSHOT CAPTURE</span><b>PHASE 6</b></div><button disabled>▣ Capture selected area</button></section>
    <section className="rail-section future-rail"><div className="rail-heading"><span>TELEMETRY CONNECTION</span><b>PHASE 7</b></div><p><i /> Not connected · generator remains functional</p></section>
    <section className="rail-section"><div className="rail-heading"><span>SURFACE</span><b>⌃</b></div><button className="surface-button" disabled>◉ Nauvis <span>⌄</span></button></section>
    <section className="rail-section confidence-row"><div><span>CONFIDENCE</span><strong>♢ High</strong></div><div><span>SOURCE</span><strong>Deterministic</strong></div></section>
  </aside>;
}
