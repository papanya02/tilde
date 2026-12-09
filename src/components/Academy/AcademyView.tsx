import { useEffect, useMemo, useState } from "react";
import { DOMAINS, type AcademyDomain, type Mission } from "../../academy/contracts";
import { MISSION_PACKS, MISSIONS } from "../../academy/catalog";
import { AcademyProgress } from "../../academy/progress";
import { MissionLifecycle } from "../../academy/missions/MissionLifecycle";
import { TerminalView } from "../Terminal/TerminalView";
import type { ProgressManager } from "../../persistence/ProgressManager";
import { LEVELS, CAMPAIGN_NAME } from "../../challenges/campaign";
import { GITHUB_REPO_URL } from "../../config";

interface Props {
  academyProgress: AcademyProgress;
  terminalProgress: ProgressManager;
  onOpenLegacy: () => void;
}

const TRACK_DETAILS: Record<AcademyDomain, { focus: string; topics: string[] }> = {
  linux: {
    focus: "Build practical Linux fluency, then apply it to realistic infrastructure investigations.",
    topics: ["Shell navigation and command-line workflows", "Users, groups and file permissions", "Processes, services and system logs", "Host investigation and operational troubleshooting"],
  },
  web: {
    focus: "Learn how modern web applications and APIs fail, and how to verify and fix common security weaknesses.",
    topics: ["HTTP fundamentals and request inspection", "Authentication and session security", "Access control and API security", "Input handling and secure remediation"],
  },
  network: {
    focus: "Understand network services, traffic, protocols and defensive monitoring.",
    topics: ["TCP/IP and service discovery concepts", "Packet analysis with PCAP fixtures", "DNS, HTTP and protocol investigation", "Network detection and monitoring"],
  },
  forensics: {
    focus: "Learn to preserve, inspect and correlate digital artifacts during an investigation.",
    topics: ["File metadata and filesystem artifacts", "Log and event analysis", "Evidence handling and timelines", "Forensic reporting"],
  },
  "incident-response": {
    focus: "Practice the investigation workflow from initial alert through containment and recovery.",
    topics: ["Alert triage and scoping", "Evidence collection and correlation", "Containment decisions", "Incident reports and lessons learned"],
  },
  "system-administration": {
    focus: "Operate reliable Linux infrastructure and diagnose common system failures.",
    topics: ["Users and access administration", "Services and configuration management", "Logging and health checks", "Backup and recovery procedures"],
  },
  "reverse-engineering": {
    focus: "Understand program behavior through static inspection and controlled analysis.",
    topics: ["Executable formats and binary structure", "Strings, symbols and metadata", "Static analysis fundamentals", "Safe toy-program analysis"],
  },
};

const DOMAIN_MARKS: Record<AcademyDomain, string> = {
  linux: "01",
  web: "02",
  network: "03",
  forensics: "04",
  "incident-response": "05",
  "system-administration": "06",
  "reverse-engineering": "07",
};

export function AcademyView({ academyProgress, terminalProgress, onOpenLegacy }: Props) {
  const [activeDomain, setActiveDomain] = useState<AcademyDomain | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const selected = selectedId ? MISSIONS.find((mission) => mission.id === selectedId) ?? null : null;
  const linuxPack = MISSION_PACKS.find((pack) => pack.id === "broken-systems");
  const caseFilesPack = MISSION_PACKS.find((pack) => pack.id === "case-files");
  const caseFilesMissions = MISSIONS.filter((mission) => mission.packId === "case-files");
  const legacyCompleted = terminalProgress.completedCount();
  const legacyPercent = Math.round((legacyCompleted / LEVELS.length) * 100);

  if (selected) {
    return (
      <MissionWorkspace
        key={selected.id}
        mission={selected}
        academyProgress={academyProgress}
        terminalProgress={terminalProgress}
        onBack={() => setSelectedId(null)}
      />
    );
  }

  const domain = activeDomain ? DOMAINS.find((item) => item.id === activeDomain) ?? null : null;
  const track = activeDomain ? TRACK_DETAILS[activeDomain] : null;

  return (
    <main className="academy-screen academy-home">
      <header className="academy-home-header">
        <div className="academy-brandline">
          <span className="academy-brand-mark">~</span>
          <span>TILDE</span>
          <span className="academy-brand-divider">/</span>
          <span className="eyebrow">CYBERSECURITY ACADEMY</span>
        </div>
        <div className="academy-header-actions">
          <a className="academy-header-link" href={GITHUB_REPO_URL} target="_blank" rel="noreferrer">CONTRIBUTE <span>↗</span></a>
          <a className="academy-header-link academy-donate-link" href="https://github.com/sponsors/papanya02" target="_blank" rel="noreferrer">DONATE <span>↗</span></a>
          <span className="academy-local-status"><i /> LOCAL PROGRESS SAVED</span>
        </div>
      </header>

      {!domain ? (
        <>
          <section className="academy-hero">
            <div>
              <span className="eyebrow">CHOOSE YOUR DISCIPLINE</span>
              <h1>Explore. Investigate. Understand.</h1>
              <p>Choose a learning track and work through practical, scenario-driven cybersecurity training.</p>
            </div>
            <div className="academy-hero-stats">
              <div><strong>{DOMAINS.length.toString().padStart(2, "0")}</strong><span>LEARNING DOMAINS</span></div>
              <div><strong>{LEVELS.length + MISSIONS.length}</strong><span>PLAYABLE MISSIONS</span></div>
              <div><strong>{legacyCompleted + academyProgress.completedCount()}</strong><span>MISSIONS COMPLETED</span></div>
            </div>
          </section>

          <section className="academy-domain-section">
            <div className="academy-section-heading">
              <div><span className="eyebrow">LEARNING PATHS</span><h2>Choose an academy</h2></div>
              <span className="academy-section-note">01 AVAILABLE NOW · 06 IN DEVELOPMENT</span>
            </div>
            <div className="academy-domain-grid">
              {DOMAINS.map((item) => {
                const available = item.id === "linux";
                return (
                  <button
                    className={"academy-domain-card " + (available ? "is-available" : "is-planned")}
                    key={item.id}
                    onClick={() => setActiveDomain(item.id)}
                    aria-label={"Open " + item.label + (available ? " academy" : " academy roadmap")}
                  >
                    <span className="academy-domain-top"><span className="academy-domain-number">{DOMAIN_MARKS[item.id]}</span><span className={available ? "academy-domain-status available" : "academy-domain-status"}>{available ? "AVAILABLE" : "IN DEVELOPMENT"}</span></span>
                    <strong>{item.label}</strong>
                    <p>{item.description}</p>
                    <span className="academy-domain-bottom">{available ? "EXPLORE LEARNING PATHS" : "VIEW LEARNING ROADMAP"} <b>↗</b></span>
                  </button>
                );
              })}
            </div>
          </section>

        </>
      ) : (
        <>
          <section className="academy-track-heading">
            <button className="academy-back-link" onClick={() => setActiveDomain(null)}>← ALL ACADEMIES</button>
            <span className="eyebrow">LEARNING DOMAIN / {DOMAIN_MARKS[domain.id]}</span>
            <h1>{domain.label}</h1>
            <p>{track?.focus ?? domain.description}</p>
          </section>

          {domain.id === "linux" ? (
            <section className="academy-path-section">
              <div className="academy-section-heading">
                <div><span className="eyebrow">LINUX LEARNING PATH</span><h2>Available programs</h2></div>
                <span className="academy-section-note">3 TRAINING PROGRAMS</span>
              </div>
              <div className="academy-path-grid">
                <article className="academy-path-card">
                  <div className="academy-path-meta"><span>FOUNDATION / BEGINNER → ADVANCED</span><span className="academy-path-state">PLAYABLE</span></div>
                  <h2>Linux Fundamentals</h2>
                  <p>The original TILDE command-line campaign. Connect through SSH, explore a virtual Linux system, discover credentials and progress through all 16 levels.</p>
                  <div className="academy-path-progress">
                    <div><strong>{legacyCompleted}/{LEVELS.length}</strong><span>LEVELS COMPLETED</span></div>
                    <div className="academy-mini-progress"><i style={{ width: legacyPercent + "%" }} /></div>
                  </div>
                  <div className="academy-path-tags"><span>16 LEVELS</span><span>SSH</span><span>{CAMPAIGN_NAME}</span></div>
                  <button className="academy-primary-action" onClick={onOpenLegacy}>OPEN LINUX FUNDAMENTALS <b>→</b></button>
                </article>

                <article className="academy-path-card academy-path-card-secondary">
                  <div className="academy-path-meta"><span>INVESTIGATION / BEGINNER → INTERMEDIATE</span><span className="academy-path-state">PLAYABLE</span></div>
                  <h2>{linuxPack?.title ?? "BROKEN SYSTEMS"}</h2>
                  <p>{linuxPack?.description ?? "Linux and infrastructure investigation scenarios."}</p>
                  <div className="academy-path-progress">
                    <div><strong>{MISSIONS.filter((mission) => mission.packId === "broken-systems" && academyProgress.isCompleted(mission.id)).length}/{MISSIONS.filter((mission) => mission.packId === "broken-systems").length}</strong><span>MISSIONS COMPLETED</span></div>
                    <div className="academy-mini-progress"><i style={{ width: Math.round((MISSIONS.filter((mission) => mission.packId === "broken-systems" && academyProgress.isCompleted(mission.id)).length / Math.max(1, MISSIONS.filter((mission) => mission.packId === "broken-systems").length)) * 100) + "%" }} /></div>
                  </div>
                  <div className="academy-path-tags"><span>3 MISSIONS</span><span>INVESTIGATION</span><span>EVIDENCE</span></div>
                  <div className="academy-mission-list">
                    {MISSIONS.filter((mission) => mission.packId === "broken-systems").map((mission, index) => {
                      const unlocked = academyProgress.isUnlocked(mission.id);
                      const completed = academyProgress.isCompleted(mission.id);
                      return (
                        <button className="academy-track-mission" key={mission.id} disabled={!unlocked} onClick={() => setSelectedId(mission.id)}>
                          <span className={"academy-track-mission-index " + (completed ? "done" : "")}>{completed ? "✓" : String(index + 1).padStart(2, "0")}</span>
                          <span className="academy-track-mission-name"><strong>{mission.title}</strong><small>{mission.estimatedMinutes} MIN · {mission.difficulty.toUpperCase()}</small></span>
                          <span className="academy-track-mission-state">{completed ? "DONE" : unlocked ? "OPEN →" : "LOCKED"}</span>
                        </button>
                      );
                    })}
                  </div>
                </article>
                <article className="academy-path-card academy-path-card-secondary case-files-card">
                  <div className="academy-path-meta"><span>FORENSICS / BEGINNER</span><span className="academy-path-state">PLAYABLE</span></div>
                  <h2>{caseFilesPack?.title ?? "CASE FILES"}</h2>
                  <p>{caseFilesPack?.description ?? "Command-line forensic investigations."}</p>
                  <div className="academy-path-progress">
                    <div><strong>{caseFilesMissions.filter((mission) => academyProgress.isCompleted(mission.id)).length}/{caseFilesMissions.length}</strong><span>CASES COMPLETED</span></div>
                    <div className="academy-mini-progress"><i style={{ width: Math.round((caseFilesMissions.filter((mission) => academyProgress.isCompleted(mission.id)).length / Math.max(1, caseFilesMissions.length)) * 100) + "%" }} /></div>
                  </div>
                  <div className="academy-path-tags"><span>REAL EVIDENCE ARCHIVE</span><span>GREP</span><span>20 MIN</span></div>
                  <div className="academy-mission-list">
                    {caseFilesMissions.map((mission, index) => {
                      const unlocked = academyProgress.isUnlocked(mission.id);
                      const completed = academyProgress.isCompleted(mission.id);
                      return <button className="academy-track-mission" key={mission.id} disabled={!unlocked} onClick={() => setSelectedId(mission.id)}>
                        <span className={"academy-track-mission-index " + (completed ? "done" : "")}>{completed ? "✓" : String(index + 1).padStart(2, "0")}</span>
                        <span className="academy-track-mission-name"><strong>{mission.title}</strong><small>{mission.estimatedMinutes} MIN · {mission.difficulty.toUpperCase()}</small></span>
                        <span className="academy-track-mission-state">{completed ? "DONE" : unlocked ? "OPEN →" : "LOCKED"}</span>
                      </button>;
                    })}
                  </div>
                </article>
              </div>
            </section>
          ) : (
            <section className="academy-roadmap-card">
              <div className="academy-roadmap-status"><span className="academy-roadmap-pulse" /> CURRICULUM IN DEVELOPMENT</div>
              <h2>What this academy will cover</h2>
              <p>This learning domain is part of the TILDE roadmap. Its catalog will become available as original labs and their verification systems are implemented.</p>
              <div className="academy-roadmap-topics">
                {(track?.topics ?? []).map((topic, index) => <div key={topic}><span>{String(index + 1).padStart(2, "0")}</span><strong>{topic}</strong></div>)}
              </div>
              <button className="academy-back-link" onClick={() => setActiveDomain(null)}>← BACK TO ALL ACADEMIES</button>
            </section>
          )}
        </>
      )}
      <footer className="academy-home-footer">
        <span>BUILT FOR HANDS-ON LEARNING · BROWSER SIMULATION</span>
        <span>Andrii Tyshkevych 2026</span>
      </footer>
    </main>
  );
}

function MissionWorkspace({ mission, academyProgress, terminalProgress, onBack }: { mission: Mission; academyProgress: AcademyProgress; terminalProgress: ProgressManager; onBack: () => void }) {
  const lifecycle = useMemo(() => new MissionLifecycle(mission, academyProgress), [mission, academyProgress]);
  const [tab, setTab] = useState<"brief" | "terminal" | "evidence">("brief");
  const [, refresh] = useState(0);
  const state = academyProgress.runtime(mission.id);
  useEffect(() => () => lifecycle.runtime.dispose(), [lifecycle]);
  const reportRequired = mission.objectives.some((objective) => objective.type === "report-submitted");
  const report = state.reports ?? {};
  const submit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const values = Object.fromEntries([...form.entries()].map(([key, value]) => [key, String(value)]));
    lifecycle.submitReport(values);
    refresh((value) => value + 1);
  };
  const addTimeline = () => {
    const evidence = state.evidence;
    const labels = ["Failed authentication", "Successful authentication", "Privilege escalation", "Suspicious command execution"];
    const current = state.timeline.length;
    const item = evidence[current] ?? evidence[0];
    lifecycle.addTimeline(labels[current] ?? "Investigation observation", item?.summary ?? "Documented from reviewed logs.", item?.observedAt ?? Date.now());
    refresh((value) => value + 1);
  };
  return (
    <main className="academy-workspace">
      <header className="academy-header compact">
        <div><button className="back-link" onClick={onBack}>← Linux & Command Line</button><span className="eyebrow">{mission.packId} / {mission.difficulty}</span><h1>{mission.title}</h1></div>
        <span className={"mission-state " + (academyProgress.isCompleted(mission.id) ? "complete" : "")}>{academyProgress.isCompleted(mission.id) ? "COMPLETED" : "IN PROGRESS"}</span>
      </header>
      <nav className="academy-tabs">{(["brief", "terminal", "evidence"] as const).map((item) => <button className={tab === item ? "active" : ""} key={item} onClick={() => setTab(item)}>{item}</button>)}</nav>
      <div className="workspace-panels">
        <section className={"academy-panel " + (tab === "brief" ? "mobile-visible" : "")}>
          <span className="eyebrow">MISSION BRIEF</span><p>{mission.briefing}</p>
          <div className="section-head"><span className="section-label">OBJECTIVES</span><span>{Object.values(state.objectiveStatus).filter((value) => value === "completed").length}/{mission.objectives.length}</span></div>
          <ul className="academy-objectives">{mission.objectives.map((objective) => <li key={objective.id} className={state.objectiveStatus[objective.id] === "completed" ? "done" : ""}><span>{state.objectiveStatus[objective.id] === "completed" ? "[x]" : "[ ]"}</span>{objective.description}</li>)}</ul>
          <details><summary>contextual hints</summary>{mission.hints.map((hint) => <p key={hint}>{hint}</p>)}</details>
          {academyProgress.isCompleted(mission.id) && <section className="completion-card"><b>MISSION COMPLETED</b><p>{mission.debrief.whatHappened}</p><p><strong>Detection:</strong> {mission.debrief.detection}</p><p><strong>Remediation:</strong> {mission.debrief.remediation}</p></section>}
        </section>
        <section className={"academy-panel academy-terminal " + (tab === "terminal" ? "mobile-visible" : "")}>
          <span className="eyebrow">ENVIRONMENT / BROWSER SIMULATION</span>
          <ScenarioTerminal lifecycle={lifecycle} progress={terminalProgress} onChange={() => refresh((value) => value + 1)} />
          <div className="runtime-status">● {lifecycle.runtime.getStatus()} · legacy campaign {terminalProgress.completedCount()}/16 retained independently</div>
        </section>
        <section className={"academy-panel " + (tab === "evidence" ? "mobile-visible" : "")}>
          <span className="eyebrow">EVIDENCE & TIMELINE</span>
          {state.evidence.length ? state.evidence.map((item) => <details className="evidence-row" key={item.id}><summary><b>{item.kind}</b> — {item.summary}</summary><small>{item.source} · verified · {new Date(item.observedAt).toISOString()}</small></details>) : <p>No evidence collected. Investigate through the terminal.</p>}
          <div className="section-head"><span className="section-label">INVESTIGATION TIMELINE</span>{mission.id === "broken-systems-03" && <button className="timeline-button" onClick={addTimeline} disabled={state.evidence.length === 0 || state.timeline.length >= 4}>add verified event</button>}</div>
          {state.timeline.map((event) => <p className="timeline-row" key={event.id}>{new Date(event.at).toISOString().slice(11, 19)} · {event.label}<br />{event.detail}</p>)}
          {reportRequired && <ReportForm mission={mission} report={report} onSubmit={submit} />}
        </section>
      </div>
      <footer className="academy-home-footer">
        <span>TILDE CYBERSECURITY ACADEMY</span>
        <span>Andrii Tyshkevych 2026</span>
      </footer>
    </main>
  );
}

function ScenarioTerminal({ lifecycle, onChange, progress }: { lifecycle: MissionLifecycle; onChange: () => void; progress: ProgressManager }) {
  return <TerminalView academyRuntime={lifecycle.runtime} progress={progress} onGameChange={onChange} onConnectionChange={() => {}} />;
}

function ReportForm({ mission, report, onSubmit }: { mission: Mission; report: Record<string, string>; onSubmit: (event: React.FormEvent<HTMLFormElement>) => void }) {
  const fields = mission.id === "case-files-01" ? ["suspect", "reasoning"] : mission.id === "broken-systems-01" ? ["account", "findings", "recommendedAction"] : mission.id === "broken-systems-02" ? ["rootCause", "configurationChange", "verification"] : ["summary", "account", "source", "timeline", "evidence", "attackSequence", "containment", "remediation"];
  return <form className="academy-report" onSubmit={onSubmit}><div className="section-head"><span className="section-label">{mission.id === "broken-systems-03" ? "INCIDENT REPORT" : "MISSION REPORT"}</span></div>{fields.map((field) => <label key={field}>{field.replace(/([A-Z])/g, " $1")}<textarea name={field} defaultValue={report[field] ?? ""} required /></label>)}<button type="submit">submit verified report</button></form>;
}
