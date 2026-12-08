import { GITHUB_REPO_URL } from "../../config";

interface StatusBarProps {
  connectedAccount: string | null;
  onHelp: () => void;
}

export function StatusBar({ connectedAccount, onHelp }: StatusBarProps) {
  return (
    <footer className="status-bar">
      <div className="status-left">
        <span className="status-dot" />
        <span className="status-text">SIMULATED SSH</span>
        <span className="status-divider" />
        <span className="status-dim">tilde.local:2222</span>
        <span className="status-divider hide-mobile" />
        <span className="status-dim hide-mobile">Debian GNU/Linux 12</span>
      </div>
      <div className="status-center">
        {connectedAccount ? (
          <span className="status-connected">connected as {connectedAccount}</span>
        ) : (
          <span className="status-dim">local client</span>
        )}
      </div>
      <div className="status-right">
        <a
          className="status-link hide-mobile"
          href={GITHUB_REPO_URL}
          target="_blank"
          rel="noreferrer"
        >
          source ↗
        </a>
        <button className="status-help" onClick={onHelp}>
          help
        </button>
      </div>
    </footer>
  );
}
