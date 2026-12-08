import type { CommandContext, CommandResult, EngineEvent, ShellState } from "./ExecutionContext";
import type { Command } from "./ExecutionContext";
import { commandRegistry } from "../commands";
import { parseLine } from "./Tokenizer";
import type { Pipeline, Redirection } from "./Tokenizer";
import type { VirtualFileSystem } from "../filesystem/VirtualFileSystem";
import type { UserManager } from "../users/UserManager";
import type { UserRecord } from "../../types/user";
import type { VirtualSystem } from "../../types/system";
import { normalizePath } from "../filesystem/PathResolver";

export interface ShellRunResult {
  output: string;
  code: number;
  clear: boolean;
  disconnect: boolean;
  events: EngineEvent[];
}

export interface ShellOptions {
  vfs: VirtualFileSystem;
  users: UserManager;
  user: UserRecord;
  system: VirtualSystem;
  home: string;
  history?: string[];
}

export class Shell {
  state: ShellState;
  private events: EngineEvent[] = [];
  private registry: Record<string, Command> = commandRegistry;

  constructor(private options: ShellOptions) {
    this.state = {
      cwd: options.home,
      oldpwd: options.home,
      home: options.home,
      env: {
        USER: options.user.name,
        LOGNAME: options.user.name,
        HOME: options.home,
        SHELL: options.user.shell,
        PATH: "/usr/local/bin:/usr/bin:/bin:/usr/local/sbin:/usr/sbin:/sbin",
        PWD: options.home,
        OLDPWD: options.home,
        TERM: "xterm-256color",
        LANG: "C.UTF-8",
        HOSTNAME: options.system.network.hostname,
        "?": "0",
      },
      history: [...(options.history ?? [])],
      lastExit: 0,
    };
  }

  run(line: string): ShellRunResult {
    this.events = [];
    const trimmed = line.trim();
    if (trimmed === "" || trimmed.startsWith("#")) {
      return { output: "", code: 0, clear: false, disconnect: false, events: [] };
    }
    this.state.history.push(trimmed);
    if (this.state.history.length > 500) this.state.history.splice(0, this.state.history.length - 500);

    const parsed = parseLine(line, this.state.env);
    if (!parsed.parsed) {
      this.state.lastExit = 2;
      this.state.env["?"] = "2";
      return {
        output: `bash: ${parsed.error ?? "syntax error"}\n`,
        code: 2,
        clear: false,
        disconnect: false,
        events: this.events,
      };
    }

    let output = "";
    let code = 0;
    let clear = false;
    let disconnect = false;
    const { pipelines, operators } = parsed.parsed;

    for (let index = 0; index < pipelines.length; index++) {
      if (index > 0 && operators[index - 1] === "&&" && code !== 0) continue;
      const result = this.runPipeline(pipelines[index]);
      output += result.output;
      code = result.code;
      clear = clear || result.clear;
      if (result.disconnect) {
        disconnect = true;
        break;
      }
    }

    this.state.lastExit = code;
    this.state.env["?"] = String(code);
    return { output, code, clear, disconnect, events: this.events };
  }

  private runPipeline(pipeline: Pipeline): ShellRunResult {
    let stdin = "";
    let output = "";
    let code = 0;
    let clear = false;
    let disconnect = false;

    for (let commandIndex = 0; commandIndex < pipeline.commands.length; commandIndex++) {
      const command = pipeline.commands[commandIndex];
      const name = command.tokens[0];
      if (!name) continue;
      const isLast = commandIndex === pipeline.commands.length - 1;
      const args = command.tokens.slice(1);
      this.events.push({ type: "command", name, args });

      const definition = this.registry[name];
      let result: CommandResult;
      if (!definition) {
        result = { stderr: `bash: ${name}: command not found\n`, code: 127 };
      } else {
        const ctx: CommandContext = {
          vfs: this.options.vfs,
          users: this.options.users,
          user: this.options.user,
          identity: this.options.users.identity(this.options.user),
          system: this.options.system,
          shell: this.state,
          stdin,
          emit: (event) => this.events.push(event),
          command: name,
          registry: this.registry,
        };
        try {
          result = definition.run(ctx, args);
        } catch (error) {
          result = {
            stderr: `${name}: ${error instanceof Error ? error.message : "unexpected error"}\n`,
            code: 1,
          };
        }
      }

      let stdout = result.stdout ?? "";
      let stderr = result.stderr ?? "";
      code = result.code ?? 0;
      clear = clear || Boolean(result.clear);
      if (result.disconnect) disconnect = true;

      let stdoutRedirected = false;
      for (const redirect of command.redirects) {
        if (redirect.fd === 2) {
          const writeResult = this.applyRedirect(redirect, stderr);
          if (writeResult.error) stderr += writeResult.error;
          else stderr = "";
        } else {
          stdoutRedirected = true;
          const writeResult = this.applyRedirect(redirect, stdout);
          if (writeResult.error) stderr += writeResult.error;
          else stdout = "";
        }
      }

      if (!stdoutRedirected && isLast) output += stdout;
      output += stderr;
      stdin = stdoutRedirected ? "" : stdout;
      if (disconnect) break;
    }

    return { output, code, clear, disconnect, events: [] };
  }

  private applyRedirect(
    redirect: Redirection,
    content: string,
  ): { error?: string; suppressed?: boolean } {
    if (redirect.target === "/dev/null") return { suppressed: true };
    const path = normalizePath(
      redirect.target.startsWith("/")
        ? redirect.target
        : `${this.state.cwd}/${redirect.target}`,
    );
    try {
      if (path === "/dev/null") return { suppressed: true };
      this.options.vfs.writeFile(path, content, this.options.users.identity(this.options.user), {
        append: redirect.mode === "append",
      });
      return {};
    } catch (error) {
      const reason =
        error && typeof error === "object" && "code" in error && error.code === "EACCES"
          ? "Permission denied"
          : error && typeof error === "object" && "code" in error && error.code === "ENOENT"
            ? "No such file or directory"
            : error && typeof error === "object" && "code" in error && error.code === "EISDIR"
              ? "Is a directory"
              : "cannot write";
      return { error: `bash: ${redirect.target}: ${reason}\n` };
    }
  }
}
