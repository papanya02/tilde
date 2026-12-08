import type { ProgressManager, AccountRuntime } from "../../persistence/ProgressManager";
import { Shell } from "../shell/Shell";
import { parseLine } from "../shell/Tokenizer";
import { parseSshCommand } from "../ssh/SSHClient";
import { authenticate } from "../ssh/Authentication";
import { homeDisplay } from "../filesystem/PathResolver";
import type { EngineEvent } from "../shell/ExecutionContext";
import { localBanner, remoteBanner } from "../../content/ascii";
import { GITHUB_REPO_URL } from "../../config";

export interface TerminalOutcome {
  output: string;
  clear: boolean;
}

interface PendingAuth {
  username: string;
  host: string;
  port: number;
  attempts: number;
}

interface RemoteSession {
  account: string;
  runtime: AccountRuntime;
  shell: Shell;
}

export interface TerminalSessionOptions {
  progress: ProgressManager;
  compact?: boolean;
  onStateChange?: () => void;
}

const LOCAL_HELP = `TILDE CLIENT SHELL
==================
This is the local client. It is not the server.

Available commands:
  ssh user@host [-p port]   open a session on a TILDE host
  about                     print the welcome banner again
  clear                     clear the terminal
  help                      show this help
  exit                      show connection help

Connection details:
  Host: tilde.local
  Port: 2222
  Initial username: tilde0
  Initial password: tilde0

Source:
  ${GITHUB_REPO_URL}

Try:
  ssh tilde0@tilde.local -p 2222
`;

export class TerminalSession {
  mode: "local" | "connected" = "local";
  private pending?: PendingAuth;
  private remote?: RemoteSession;
  private localHistory: string[] = [];
  private historyIndex = -1;

  constructor(private options: TerminalSessionOptions) {}

  get progress(): ProgressManager {
    return this.options.progress;
  }

  get connectedAccount(): string | null {
    return this.mode === "connected" && this.remote ? this.remote.account : null;
  }

  get isPasswordPrompt(): boolean {
    return Boolean(this.pending);
  }

  banner(): string {
    return localBanner(this.options.compact);
  }

  prompt(): string {
    if (this.pending) return `${this.pending.username}@tilde.local's password: `;
    if (this.mode === "connected" && this.remote) {
      const display = homeDisplay(this.remote.shell.state.cwd, this.remote.shell.state.home);
      if (this.options.compact) {
        return `\x1b[1;32m${this.remote.account}\x1b[0m:\x1b[1;34m${display}\x1b[0m$ `;
      }
      return `\x1b[1;32m${this.remote.account}@tilde\x1b[0m:\x1b[1;34m${display}\x1b[0m$ `;
    }
    if (this.options.compact) {
      return `\x1b[1;32m~\x1b[0m$ `;
    }
    return `\x1b[1;32mguest@tilde-client\x1b[0m:\x1b[1;34m~\x1b[0m$ `;
  }

  submit(line: string): TerminalOutcome {
    this.historyIndex = -1;
    if (this.pending) return this.submitPassword(line);
    if (this.mode === "connected" && this.remote) {
      return this.submitRemote(line);
    }
    return this.submitLocal(line);
  }

  submitPassword(password: string): TerminalOutcome {
    if (!this.pending) return { output: "", clear: false };
    const pending = this.pending;
    const result = authenticate(pending.username, password, {
      known: this.progress.isKnownAccount(pending.username),
      unlocked: this.progress.isUnlocked(pending.username),
    });
    if (!result.ok) {
      if (result.fatal) {
        this.pending = undefined;
        this.options.onStateChange?.();
        return { output: `${result.message}\n`, clear: false };
      }
      pending.attempts++;
      if (pending.attempts >= 3) {
        this.pending = undefined;
        this.options.onStateChange?.();
        return { output: `Permission denied (publickey,password).\n`, clear: false };
      }
      return { output: `Permission denied, please try again.\n`, clear: false };
    }

    this.pending = undefined;
    const account = pending.username;
    const runtime = this.progress.ensureAccount(account);
    const user = this.progress.users.getUser(account);
    if (!user) {
      return { output: `Permission denied (publickey,password).\n`, clear: false };
    }
    const shell = new Shell({
      vfs: runtime.vfs,
      users: this.progress.users,
      user,
      system: runtime.system,
      home: user.home,
      history: runtime.history,
    });
    this.remote = { account, runtime, shell };
    this.mode = "connected";
    this.progress.setLastAccount(account);

    const motd = runtime.vfs.readRaw("/etc/motd") ?? "";
    const motdEvents: EngineEvent[] = [{ type: "file-read", path: "/etc/motd" }];
    this.progress.recordEvents(account, motdEvents);
    this.progress.saveRuntime(account, {
      ...runtime,
      history: shell.state.history,
    });

    const output = remoteBanner(
      account,
      motd,
      {
        lastLogin: "Mon Dec 07 22:14:07 2026 from 10.42.0.5",
        system: "Debian GNU/Linux 12",
        hostname: "tilde",
      },
      this.options.compact,
    );
    this.options.onStateChange?.();
    return { output, clear: false };
  }

  private submitLocal(line: string): TerminalOutcome {
    const trimmed = line.trim();
    if (trimmed === "") return { output: "", clear: false };
    this.localHistory.push(trimmed);
    const parsed = parseLine(line, { HOME: "/home/guest" });
    if (!parsed.parsed) {
      return { output: `bash: ${parsed.error ?? "syntax error"}\n`, clear: false };
    }
    let output = "";
    for (const pipeline of parsed.parsed.pipelines) {
      const command = pipeline.commands[0];
      if (!command || command.tokens.length === 0) continue;
      const name = command.tokens[0];
      const args = command.tokens.slice(1);
      if (name === "clear") return { output: "", clear: true };
      if (name === "about" || name === "welcome") {
        output += localBanner(this.options.compact);
        continue;
      }
      if (name === "help") {
        output += LOCAL_HELP;
        continue;
      }
      if (name === "exit") {
        output +=
          "There is no running remote session. Use `ssh user@tilde.local -p 2222` to connect.\n";
        continue;
      }
      if (name === "ssh") {
        output += this.beginSsh(args);
        continue;
      }
      output += `bash: ${name}: command not found\n`;
    }
    return { output, clear: false };
  }

  private beginSsh(args: string[]): string {
    const parsed = parseSshCommand(args);
    if (parsed.error) return `${parsed.error}\n`;
    const request = parsed.request!;
    if (request.host !== "tilde.local" && request.host !== "tilde") {
      return `ssh: Could not resolve hostname ${request.host}: Name or service not known\n`;
    }
    if (request.port !== 2222) {
      return `ssh: connect to host tilde.local port ${request.port}: Connection refused\n`;
    }
    this.pending = {
      username: request.username,
      host: "tilde.local",
      port: request.port,
      attempts: 0,
    };
    this.options.onStateChange?.();
    return `Connecting to tilde.local...\nAuthenticating user...\n`;
  }

  private submitRemote(line: string): TerminalOutcome {
    if (!this.remote) return { output: "", clear: false };
    const remote = this.remote;
    const result = remote.shell.run(line);
    const runtime = remote.runtime;
    runtime.history = remote.shell.state.history;

    const events = [...result.events];
    this.progress.recordEvents(remote.account, events);
    this.progress.recordOutput(remote.account, result.output);
    this.progress.saveRuntime(remote.account, runtime);
    const completion = this.progress.checkCompletion(remote.account);

    let output = result.output;
    if (completion.firstCompletion) {
      if (completion.nextAccount) {
        output += `\n[✓] LEVEL COMPLETE\n\nNext account unlocked: ${completion.nextAccount}\n\nUse the recovered password to continue.\n`;
      } else if (completion.campaignComplete) {
        output += this.campaignBanner();
      }
    }

    if (result.disconnect) {
      this.progress.saveRuntime(remote.account, runtime);
      this.remote = undefined;
      this.mode = "local";
      output += "Connection to tilde.local closed.\\n";
    }
    // Keep the mission panel in sync after every command, not just completion.
    this.options.onStateChange?.();
    return { output, clear: result.clear };
  }

  campaignBanner(): string {
    return `
========================================
             TILDE COMPLETE
========================================

You have explored all 16 accounts.

You learned to navigate the filesystem,
investigate users and groups,
search logs, inspect processes,
repair services, investigate networks,
analyze scheduled jobs,
examine archives and Git history.

You started with a username and password.

You finished by understanding the system.

Final flag: TILDE{you_found_the_way}

Explore beyond the prompt.
========================================
`;
  }

  historyUp(): string | null {
    const history = this.historySource();
    if (history.length === 0) return null;
    if (this.historyIndex === -1) this.historyIndex = history.length;
    this.historyIndex = Math.max(0, this.historyIndex - 1);
    return history[this.historyIndex] ?? null;
  }

  historyDown(): string | null {
    const history = this.historySource();
    if (this.historyIndex === -1) return null;
    this.historyIndex = Math.min(history.length, this.historyIndex + 1);
    if (this.historyIndex >= history.length) {
      this.historyIndex = -1;
      return "";
    }
    return history[this.historyIndex] ?? "";
  }

  private historySource(): string[] {
    if (this.pending) return [];
    if (this.mode === "connected" && this.remote) return this.remote.shell.state.history;
    return this.localHistory;
  }

  cancelAuth(): void {
    if (!this.pending) return;
    this.pending = undefined;
    this.options.onStateChange?.();
  }

  forceDisconnect(): void {
    if (this.remote) {
      this.progress.saveRuntime(this.remote.account, this.remote.runtime);
    }
    this.remote = undefined;
    this.mode = "local";
    this.pending = undefined;
    this.options.onStateChange?.();
  }
}
