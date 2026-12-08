import { useCallback, useState } from "react";
import { ProgressManager } from "../persistence/ProgressManager";
import { LocalStorageAdapter } from "../persistence/Storage";
import { UserManager } from "../engine/users/UserManager";
import { Sidebar } from "../components/Sidebar/Sidebar";
import { ChallengePanel } from "../components/ChallengePanel/ChallengePanel";
import { TerminalView } from "../components/Terminal/TerminalView";
import { StatusBar } from "../components/StatusBar/StatusBar";
import { HelpModal } from "../components/HelpModal/HelpModal";
import { GITHUB_REPO_URL } from "../config";
import { LEVELS } from "../challenges/campaign";
import { AcademyProgress } from "../academy/progress";
import { AcademyView } from "../components/Academy/AcademyView";

export function App() {
  const [progress] = useState(
    () => new ProgressManager(new LocalStorageAdapter(), new UserManager()),
  );
  const [selected, setSelected] = useState(() => progress.currentAccount());
  const [version, setVersion] = useState(0);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [missionOpen, setMissionOpen] = useState(() => window.innerWidth > 720);
  const [helpOpen, setHelpOpen] = useState(false);
  const [resetKey, setResetKey] = useState(0);
  const [connectedAccount, setConnectedAccount] = useState<string | null>(null);
  // Academy is the product entry point; the legacy campaign is opened from its Linux track.
  const [academyOpen, setAcademyOpen] = useState(true);
  const [academyProgress] = useState(() => new AcademyProgress(new LocalStorageAdapter()));

  const bump = useCallback(() => setVersion((value) => value + 1), []);

  const handleGameChange = useCallback(() => {
    bump();
    setSelected(progress.currentAccount());
  }, [bump, progress]);

  const handleSelect = (account: string) => {
    setSelected(account);
    setMissionOpen(true);
    setSidebarOpen(false);
  };

  const handleReset = (kind: "environment" | "campaign" | "all") => {
    if (kind === "environment") {
      progress.resetEnvironment(selected);
      setSelected(progress.currentAccount());
    } else if (kind === "campaign") {
      progress.resetCampaign();
      setSelected("tilde0");
    } else {
      progress.resetAll();
      setSelected("tilde0");
    }
    setConnectedAccount(null);
    setResetKey((key) => key + 1);
    setHelpOpen(false);
    bump();
  };

  void version;
  const completed = progress.completedCount();
  const percent = Math.round((completed / LEVELS.length) * 100);

  if (academyOpen) {
    return (
      <AcademyView
        academyProgress={academyProgress}
        terminalProgress={progress}
        onOpenLegacy={() => setAcademyOpen(false)}
      />
    );
  }

  return (
    <div className={"app-shell " + (sidebarOpen ? "drawer-open" : "")}>
      <Sidebar
        progress={progress}
        selected={selected}
        onSelect={handleSelect}
        onHelp={() => setHelpOpen(true)}
        onClose={() => setSidebarOpen(false)}
      />

      <div className="app-main">
        <header className="topbar">
          <div className="topbar-left">
            <button
              className="icon-button menu-button"
              onClick={() => setSidebarOpen(true)}
              aria-label="Open campaign menu"
              aria-expanded={sidebarOpen}
            >
              ☰
            </button>
            <div className="topbar-brand">
              <span className="topbar-tilde">~</span>
              <span className="topbar-name">tilde</span>
              <span className="topbar-sep">/</span>
              <span className="topbar-campaign">the night shift</span>
            </div>
          </div>

          <div className="topbar-right">
            <span className="topbar-progress" title={completed + " of 16 accounts complete"}>
              <span className="topbar-progress-bar">
                <span style={{ width: percent + "%" }} />
              </span>
              <span>{String(completed).padStart(2, "0")}/{LEVELS.length}</span>
            </span>
            <button className="topbar-link" onClick={() => setAcademyOpen(true)}>academy</button>
            <a className="topbar-link hide-small" href={GITHUB_REPO_URL} target="_blank" rel="noreferrer">
              source ↗
            </a>
            <button
              className={"topbar-link mission-toggle " + (missionOpen ? "is-active" : "")}
              onClick={() => setMissionOpen((open) => !open)}
              aria-expanded={missionOpen}
            >
              {missionOpen ? "hide brief" : "mission brief"}
            </button>
            <button className="icon-button" onClick={() => setHelpOpen(true)} aria-label="Help and about">
              ?
            </button>
          </div>
        </header>

        <div className={"workspace " + (missionOpen ? "brief-visible" : "brief-hidden")}>
          <TerminalView
            key={resetKey}
            progress={progress}
            onGameChange={handleGameChange}
            onConnectionChange={setConnectedAccount}
          />

          <aside className={"mission-drawer " + (missionOpen ? "is-open" : "")}>
            <ChallengePanel
              key={selected}
              progress={progress}
              account={selected}
              onProgressChange={bump}
              onHelp={() => setHelpOpen(true)}
              onClose={() => setMissionOpen(false)}
            />
          </aside>
        </div>

        <StatusBar connectedAccount={connectedAccount} onHelp={() => setHelpOpen(true)} />
      </div>

      {sidebarOpen && <div className="drawer-backdrop" onClick={() => setSidebarOpen(false)} />}
      <HelpModal
        open={helpOpen}
        progress={progress}
        targetAccount={selected}
        onClose={() => setHelpOpen(false)}
        onReset={handleReset}
      />
    </div>
  );
}
