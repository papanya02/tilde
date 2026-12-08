import { useEffect, useState } from "react";
import type { ProgressManager } from "../../persistence/ProgressManager";
import { GITHUB_REPO_LABEL, GITHUB_REPO_URL } from "../../config";

interface HelpModalProps {
  open: boolean;
  progress: ProgressManager;
  targetAccount: string;
  onClose: () => void;
  onReset: (kind: "environment" | "campaign" | "all") => void;
}

type ResetKind = "environment" | "campaign" | "all";

const RESET_TEXT: Record<ResetKind, { title: string; body: string; action: string }> = {
  environment: {
    title: "Reset current environment?",
    body: "The current account's filesystem, service state, generated keys and command history will be restored to the original snapshot. Completed levels and unlocked accounts are kept.",
    action: "RESET ENVIRONMENT",
  },
  campaign: {
    title: "Reset the campaign?",
    body: "All completion records, evidence, hints, account filesystems and unlocked accounts will be cleared. You will return to LEVEL 00 with only the initial credentials.",
    action: "RESET CAMPAIGN",
  },
  all: {
    title: "Reset all progress?",
    body: "This removes the versioned TILDE save from local storage and returns the entire application to a first-run state.",
    action: "RESET EVERYTHING",
  },
};

export function HelpModal({ open, progress, targetAccount, onClose, onReset }: HelpModalProps) {
  const [pending, setPending] = useState<ResetKind | null>(null);

  useEffect(() => {
    if (!open) setPending(null);
    const handler = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    if (open) window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [open, onClose]);

  if (!open) return null;
  const current = targetAccount;
  const confirmation = pending ? RESET_TEXT[pending] : null;

  return (
    <div className="modal-backdrop" onMouseDown={onClose}>
      <div className="modal" onMouseDown={(event) => event.stopPropagation()} role="dialog" aria-modal="true">
        <div className="modal-head">
          <div>
            <div className="eyebrow">TILDE / HELP</div>
            <h2>About the wargame</h2>
          </div>
          <button className="icon-button" onClick={onClose} aria-label="Close">
            ×
          </button>
        </div>

        <div className="modal-body">
          <p className="modal-lede">
            <strong>tilde</strong> is a browser-based Linux wargame. You connect to virtual
            accounts, investigate a filesystem, recover credentials and use them to reach the next
            machine. The campaign is <em>The Night Shift</em>.
          </p>

          <div className="modal-section">
            <h3>Simulation disclosure</h3>
            <ul>
              <li>TILDE runs entirely in your browser. There is no backend.</li>
              <li>SSH authentication and the tilde.local host are simulated.</li>
              <li>Linux commands operate on a deterministic virtual filesystem.</li>
              <li>No real remote server is contacted by the game.</li>
              <li>Progress is stored locally in this browser using a versioned save.</li>
              <li>
                Passwords are educational game data, not protected secrets. Do not reuse them
                anywhere real.
              </li>
            </ul>
          </div>

          <div className="modal-section">
            <h3>Terminal controls</h3>
            <div className="control-grid">
              <span>submit command</span><code>Enter</code>
              <span>command history</span><code>↑ / ↓</code>
              <span>edit line</span><code>← / → / Home / End</code>
              <span>interrupt / cancel</span><code>Ctrl+C</code>
              <span>clear screen</span><code>Ctrl+L</code>
              <span>copy / paste</span><code>Ctrl+Shift+C / V</code>
            </div>
            <p className="micro-copy">
              Password entry is hidden by the SSH simulation, just like a real terminal prompt.
            </p>
          </div>

          <div className="modal-section">
            <h3>Open source</h3>
            <p className="modal-lede">
              TILDE is open source under the MIT license. The source, issues and contribution
              notes live at{" "}
              <a className="text-link" href={GITHUB_REPO_URL} target="_blank" rel="noreferrer">
                {GITHUB_REPO_LABEL} ↗
              </a>
              . Stars, bug reports and new missions are welcome.
            </p>
          </div>

          <div className="modal-section">
            <h3>Progress &amp; resets</h3>
            <p className="micro-copy">
              Completed levels: {progress.completedCount()} / 16 · Save format v
              {progress.state.version} · Last account: {progress.state.lastAccount ?? "none"}
            </p>
            <div className="reset-actions">
              <button className="danger-button subtle" onClick={() => setPending("environment")}>
                reset account environment
              </button>
              <button className="danger-button subtle" onClick={() => setPending("campaign")}>
                reset campaign
              </button>
              <button className="danger-button" onClick={() => setPending("all")}>
                reset all progress
              </button>
            </div>
            {pending === "environment" && (
              <p className="micro-copy">Target account: {current}</p>
            )}
          </div>

          {confirmation && pending && (
            <div className="confirm-box">
              <strong>{confirmation.title}</strong>
              <p>{confirmation.body}</p>
              <div className="confirm-actions">
                <button className="ghost-button compact" onClick={() => setPending(null)}>
                  CANCEL
                </button>
                <button
                  className="danger-button"
                  onClick={() => {
                    onReset(pending);
                    setPending(null);
                  }}
                >
                  {confirmation.action}
                </button>
              </div>
            </div>
          )}
        </div>

        <div className="modal-foot">
          <span className="dim">~ tilde — Explore beyond the prompt.</span>
          <span className="dim">OPEN SOURCE / MIT</span>
        </div>
      </div>
    </div>
  );
}
