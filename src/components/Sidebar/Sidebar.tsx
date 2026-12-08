import type { ProgressManager } from "../../persistence/ProgressManager";
import { LEVELS, CAMPAIGN_NAME } from "../../challenges/campaign";
import { GITHUB_REPO_LABEL, GITHUB_REPO_URL } from "../../config";

interface SidebarProps {
  progress: ProgressManager;
  selected: string;
  onSelect: (account: string) => void;
  onHelp: () => void;
  onClose: () => void;
}

export function Sidebar({ progress, selected, onSelect, onHelp, onClose }: SidebarProps) {
  const completed = progress.completedCount();
  const percent = Math.round((completed / LEVELS.length) * 100);

  return (
    <aside className="sidebar">
      <div className="sidebar-top">
        <div className="brand">
          <span className="brand-mark">~</span>
          <span className="brand-name">tilde</span>
        </div>
        <p className="brand-tagline">Explore beyond the prompt.</p>
        <button className="icon-button sidebar-close" onClick={onClose} aria-label="Close menu">
          ×
        </button>
      </div>

      <div className="access-card">
        <div className="access-head">
          <span className="eyebrow">SSH ACCESS</span>
          <span className="access-live">
            <span className="dot" /> online
          </span>
        </div>
        <div className="access-host">
          tilde.local<span className="muted">:2222</span>
        </div>
        <div className="access-line">
          <span className="dim">user</span> tilde0
        </div>
        <div className="access-line">
          <span className="dim">pass</span> tilde0
        </div>
      </div>

      <div className="campaign-block">
        <div className="eyebrow">CAMPAIGN</div>
        <div className="campaign-name">{CAMPAIGN_NAME}</div>
        <div className="progress-track">
          <div className="progress-fill" style={{ width: `${percent}%` }} />
        </div>
        <div className="progress-label">
          <span>{String(completed).padStart(2, "0")} / {LEVELS.length} accounts</span>
          <span>{percent}%</span>
        </div>
      </div>

      <div className="levels-heading">
        <span className="eyebrow">LEVELS</span>
        <span className="levels-hint">select to inspect</span>
      </div>

      <nav className="level-list" aria-label="Campaign levels">
        {LEVELS.map(({ challenge }) => {
          const isCompleted = progress.isCompleted(challenge.account);
          const isUnlocked = progress.isUnlocked(challenge.account);
          const isCurrent = challenge.account === selected;
          const status = isCompleted ? "complete" : isUnlocked ? "open" : "locked";
          return (
            <button
              key={challenge.id}
              className={`level-item ${status} ${isCurrent ? "selected" : ""}`}
              onClick={() => onSelect(challenge.account)}
              title={
                isCompleted
                  ? "Completed — revisit account"
                  : isUnlocked
                    ? "Unlocked — connect with ssh"
                    : "Locked — finish the previous level"
              }
            >
              <span className="level-number">{String(challenge.level).padStart(2, "0")}</span>
              <span className="level-title">{challenge.title}</span>
              <span className="level-marker">
                {isCompleted ? "✓" : isUnlocked ? "›" : "·"}
              </span>
            </button>
          );
        })}
      </nav>

      <div className="sidebar-footer">
        <a
          className="sidebar-github"
          href={GITHUB_REPO_URL}
          target="_blank"
          rel="noreferrer"
        >
          <span>github</span>
          <span>{GITHUB_REPO_LABEL} ↗</span>
        </a>
        <button className="ghost-button" onClick={onHelp}>
          <span>? help / about</span>
          <span className="dim">simulation</span>
        </button>
        <div className="sidebar-signature">
          <span className="dot" /> tilde v1.0 — local save
        </div>
      </div>
    </aside>
  );
}
