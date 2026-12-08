import { useState } from "react";
import type { ProgressManager } from "../../persistence/ProgressManager";
import type { Challenge } from "../../types/challenge";

interface ChallengePanelProps {
  progress: ProgressManager;
  account: string;
  onProgressChange: () => void;
  onHelp: () => void;
  onClose: () => void;
}

export function ChallengePanel({
  progress,
  account,
  onProgressChange,
  onHelp,
  onClose,
}: ChallengePanelProps) {
  const [copied, setCopied] = useState(false);
  const [answer, setAnswer] = useState("");
  const [answerFeedback, setAnswerFeedback] = useState<"correct" | "incorrect" | "">("");
  const level = progress.level(account);
  if (!level) {
    return (
      <section className="challenge-panel">
        <div className="panel-empty">Select an account from the campaign list.</div>
      </section>
    );
  }

  const completed = progress.isCompleted(account);
  const unlocked = progress.isUnlocked(account);
  const evaluation = progress.evaluate(account);
  const hintCount = progress.hintCount(account);
  const status = completed ? "COMPLETE" : unlocked ? "CURRENT" : "LOCKED";
  const previousAccount = level.level > 0 ? `tilde${level.level - 1}` : undefined;
  const manualChecks = progress.verificationChecks(account);
  const answerCorrect = Boolean(progress.accountProgress(account).answerCorrect);
  const satisfied = completed ? evaluation.results.length + 1 : evaluation.results.filter((result, index) =>
    result.satisfied || manualChecks[index],
  ).length + (answerCorrect ? 1 : 0);
  const total = evaluation.results.length + 1;
  const verifyPercent = total === 0 ? 100 : Math.round((satisfied / total) * 100);
  const command = `ssh ${level.account}@tilde.local -p 2222`;

  const reveal = (index: number) => {
    progress.revealHint(account, index);
    onProgressChange();
  };

  const copyCommand = async () => {
    try {
      await navigator.clipboard.writeText(command);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1400);
    } catch {
      setCopied(false);
    }
  };

  return (
    <section className={`challenge-panel ${completed ? "is-complete" : ""}`}>
      <div className="dossier-head">
        <div className="dossier-kicker">
          <span className="level-tag">LEVEL {String(level.level).padStart(2, "0")}</span>
          <span className={`status-chip ${status.toLowerCase()}`}>{status}</span>
          <button
            className="dossier-close"
            onClick={onClose}
            aria-label="Close mission brief"
            title="Hide mission brief"
          >
            ×
          </button>
        </div>
        <h1>{level.title}</h1>
        <div className="mission-meta">
          <span className="meta-chip">{level.account}@tilde</span>
          <span className={`meta-chip difficulty ${level.difficulty}`}>{level.difficulty}</span>
          {level.nextAccount ? (
            <span className="meta-chip next">next ▸ {level.nextAccount}</span>
          ) : (
            <span className="meta-chip next">final station</span>
          )}
        </div>
        <p className="mission-description">{level.description}</p>
      </div>

      <div className="dossier-body">
        {!unlocked && (
          <div className="locked-banner">
            <span className="locked-icon">⊘</span>
            <div>
              <strong>ACCOUNT LOCKED</strong>
              <p>
                Recover the credential from {previousAccount ?? "the previous station"} and complete
                that level before this SSH account becomes available.
              </p>
            </div>
          </div>
        )}

        {unlocked && (
          <div className="verify-strip">
            <div className="section-head">
              <span className="section-label">VERIFICATION</span>
              <span className="section-note">
                {satisfied}/{total}
              </span>
            </div>
            <div className="verify-bar">
              <span style={{ width: `${verifyPercent}%` }} />
            </div>
          </div>
        )}

        {completed && (
          <div className="complete-banner">
            <div className="complete-title">[✓] MISSION COMPLETED</div>
            {level.nextAccount ? (
              <>
                <div className="complete-unlocked">NEXT STATION UNLOCKED ▸ {level.nextAccount}</div>
                <div className="complete-note">Credential accepted. Connect to the next account when you are ready.</div>
              </>
            ) : (
              <div className="complete-note">
                Campaign complete. The final flag is waiting in the terminal evidence.
              </div>
            )}
          </div>
        )}

        <div className="section">
          <div className="section-head">
            <span className="section-label">OBJECTIVES</span>
            <span className="section-note">{level.objectives.length} steps</span>
          </div>
          <ul className="objective-list">
            {level.objectives.map((objective) => (
              <li key={objective}>{objective}</li>
            ))}
          </ul>
        </div>

        <div className="section">
          <div className="section-head">
            <span className="section-label">ACCESS</span>
            <button className="copy-button" onClick={copyCommand}>
              {copied ? "copied ✓" : "copy"}
            </button>
          </div>
          <div className="access-command">
            <span className="prompt-sign">$</span>
            <code>{command}</code>
          </div>
          <p className="micro-copy">
            The password is recovered inside the account. Type the SSH command yourself.
          </p>
        </div>

        {unlocked && (
          <details className="dossier-details" open>
            <summary>
              <span className="details-marker" aria-hidden="true" />
              <span>verification detail</span>
              <span className="details-count">
                {satisfied}/{total}
              </span>
            </summary>
            <ul className="check-list interactive-check-list">
              {evaluation.results.map((result, index) => {
                const checked = completed || result.satisfied || Boolean(manualChecks[index]);
                return (
                  <li key={`${result.label}-${index}`} className={checked ? "done" : ""}>
                    <label className="verification-task">
                      <input
                        type="checkbox"
                        checked={checked}
                        disabled={completed || result.satisfied}
                        onChange={(event) => {
                          progress.setVerificationCheck(account, index, event.target.checked);
                          onProgressChange();
                        }}
                      />
                      <span>{result.label}</span>
                    </label>
                    {result.satisfied && <span className="verification-source">detected</span>}
                  </li>
                );
              })}
              <li className={answerCorrect || completed ? "done" : ""}>
                <form
                  className="verification-answer"
                  onSubmit={(event) => {
                    event.preventDefault();
                    const correct = progress.submitVerificationAnswer(account, answer);
                    setAnswerFeedback(correct ? "correct" : "incorrect");
                    if (correct) setAnswer("");
                    onProgressChange();
                  }}
                >
                  <label htmlFor="verification-answer">
                    {level.nextAccount ? "Enter the recovered handover credential" : "Enter the final flag"}
                  </label>
                  <div className="verification-answer-row">
                    <input
                      id="verification-answer"
                      value={answer}
                      onChange={(event) => {
                        setAnswer(event.target.value);
                        setAnswerFeedback("");
                      }}
                      placeholder={level.nextAccount ? "handover password" : "TILDE{...}"}
                      disabled={answerCorrect || completed}
                      autoComplete="off"
                      spellCheck={false}
                    />
                    <button type="submit" disabled={answerCorrect || completed || !answer.trim()}>
                      {answerCorrect || completed ? "verified ✓" : "check answer"}
                    </button>
                  </div>
                  {answerFeedback === "correct" && <span className="answer-feedback success">Correct answer — saved.</span>}
                  {answerFeedback === "incorrect" && <span className="answer-feedback error">Not quite. Check the handover notes and try again.</span>}
                </form>
              </li>
            </ul>
          </details>
        )}

        <details className="dossier-details">
          <summary>
            <span className="details-marker" aria-hidden="true" />
            <span>situation report</span>
            <span className="details-hint">story</span>
          </summary>
          <p className="story-text">{level.story}</p>
        </details>

        <div className="section hints-section">
          <div className="section-head">
            <span className="section-label">HINTS</span>
            <span className="section-note">
              {hintCount}/{level.hints.length} used
            </span>
          </div>
          {unlocked || completed ? (
            <div className="hint-list">
              {level.hints.map((hint, index) => {
                if (index > hintCount) return null;
                const revealed = index < hintCount;
                return (
                  <div key={index} className={`hint ${revealed ? "revealed" : ""}`}>
                    <div className="hint-head">
                      <span>HINT {String(index + 1).padStart(2, "0")}</span>
                      {revealed ? (
                        <span className="hint-state">revealed</span>
                      ) : (
                        <button className="hint-button" onClick={() => reveal(index)}>
                          reveal hint
                        </button>
                      )}
                    </div>
                    {revealed && <p>{hint}</p>}
                  </div>
                );
              })}
              <p className="hint-note">Hint usage is tracked but never penalized.</p>
            </div>
          ) : (
            <p className="micro-copy">
              Hints unlock with this account. Complete the previous level and recover its handover
              credential.
            </p>
          )}
        </div>

        <button className="ghost-button compact" onClick={onHelp}>
          simulation disclosure
        </button>
      </div>
    </section>
  );
}

export type { Challenge };
