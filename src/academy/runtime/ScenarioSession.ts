import type { TerminalOutcome } from "../../engine/terminal/TerminalSession";
import { BrowserSimulationRuntime } from "./BrowserSimulationRuntime";

/** Adapter that lets the established xterm view drive an Academy scenario. */
export class ScenarioSession {
  mode: "connected" = "connected";
  constructor(private runtime: BrowserSimulationRuntime, private onStateChange?: () => void) {
    if (runtime.getStatus() === "idle") runtime.start();
  }
  get connectedAccount(): string { return "tilde"; }
  get isPasswordPrompt(): boolean { return false; }
  banner(): string { return "TILDE ACADEMY / BROWSER SIMULATION\nDeterministic scenario runtime. No host commands are executed.\n\n"; }
  prompt(): string { return "\x1b[1;32mtilde@academy\x1b[0m:\x1b[1;34m~\x1b[0m$ "; }
  submit(line: string): TerminalOutcome { const result = this.runtime.executeCommand(line); this.onStateChange?.(); return { output: result.output, clear: result.clear }; }
  submitPassword(_password: string): TerminalOutcome { return { output: "", clear: false }; }
  cancelAuth(): void { this.onStateChange?.(); }
  forceDisconnect(): void { this.runtime.stop(); this.onStateChange?.(); }
  historyUp(): string | null { const history = this.runtime.getSnapshot().commandHistory; return history.at(-1) ?? null; }
  historyDown(): string | null { return ""; }
}
