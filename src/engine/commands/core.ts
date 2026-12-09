import type { Command, CommandContext, CommandResult } from "../shell/ExecutionContext";
import { fail, ok } from "../shell/ExecutionContext";
import { fileSize, VirtualFsError } from "../filesystem/VirtualFileSystem";
import { baseName, homeDisplay, resolvePath } from "../filesystem/PathResolver";
import { formatLongLine, fsFail, simpleError } from "./helpers";

function readInputs(
  ctx: CommandContext,
  files: string[],
  command: string,
  options: { numbers?: boolean } = {},
): { text: string; errors: string[] } {
  if (files.length === 0) {
    let text = ctx.stdin;
    if (options.numbers) {
      text = text
        .split("\n")
        .map((line, index) => `${String(index + 1).padStart(6)}\t${line}`)
        .join("\n");
    }
    return { text, errors: [] };
  }
  let text = "";
  const errors: string[] = [];
  for (const file of files) {
    try {
      const read = ctx.vfs.readFile(file, ctx.identity, ctx.shell.cwd, ctx.shell.home);
      ctx.emit({ type: "file-read", path: read.path });
      let content = read.node.content;
      if (options.numbers) {
        content = content
          .split("\n")
          .map((line, index) => `${String(index + 1).padStart(6)}\t${line}`)
          .join("\n");
      }
      text += content;
    } catch (error) {
      errors.push(
        error instanceof VirtualFsError
          ? `${command}: ${file}: ${error.code === "EACCES" ? "Permission denied" : error.code === "EISDIR" ? "Is a directory" : "No such file or directory"}`
          : `${command}: ${file}: error`,
      );
    }
  }
  return { text, errors };
}

export const pwd: Command = {
  name: "pwd",
  usage: "pwd",
  description: "Print the name of the current working directory.",
  run(ctx) {
    return ok(`${ctx.shell.cwd}\n`);
  },
};

export const cd: Command = {
  name: "cd",
  usage: "cd [directory]",
  description: "Change the current working directory.",
  run(ctx, args) {
    let target = args[0];
    if (!target || target === "~") target = ctx.shell.home;
    if (target === "-") target = ctx.shell.oldpwd || ctx.shell.home;
    try {
      const resolved = ctx.vfs.resolve(target, ctx.identity, ctx.shell.cwd, ctx.shell.home);
      if (resolved.node.type !== "dir") {
        return simpleError(`bash: cd: ${target}: Not a directory`);
      }
      ctx.shell.oldpwd = ctx.shell.cwd;
      ctx.shell.cwd = resolved.path;
      ctx.shell.env.PWD = resolved.path;
      ctx.shell.env.OLDPWD = ctx.shell.oldpwd;
      if (args[0] === "-") return ok(`${resolved.path}\n`);
      return ok();
    } catch (error) {
      const reason =
        error instanceof VirtualFsError
          ? error.code === "EACCES"
            ? "Permission denied"
            : error.code === "ENOTDIR"
              ? "Not a directory"
              : "No such file or directory"
          : "No such file or directory";
      return simpleError(`bash: cd: ${args[0] ?? target}: ${reason}`);
    }
  },
};

export const ls: Command = {
  name: "ls",
  usage: "ls [-a] [-l] [-h] [--] [path ...]",
  description: "List directory contents.",
  run(ctx, args) {
    let all = false;
    let long = false;
    let human = false;
    let separator = false;
    const paths: string[] = [];

    for (const arg of args) {
      if (!separator && arg === "--") {
        separator = true;
        continue;
      }
      if (!separator && arg.startsWith("-") && arg.length > 1) {
        for (const ch of arg.slice(1)) {
          if (ch === "a") all = true;
          else if (ch === "l") long = true;
          else if (ch === "h") human = true;
          else if (ch === "1") {
            /* single column is the default */
          } else {
            return simpleError(`ls: invalid option -- '${ch}'`);
          }
        }
        continue;
      }
      paths.push(arg);
    }
    if (paths.length === 0) paths.push(".");

    let out = "";
    let hadError = false;
    paths.forEach((path, pathIndex) => {
      try {
        const resolved = ctx.vfs.resolve(path, ctx.identity, ctx.shell.cwd, ctx.shell.home);
        const display = path === "." && paths.length === 1 ? "" : path;
        if (resolved.node.type !== "dir") {
          if (paths.length > 1) out += `${display}:\n`;
          out +=
            (long
              ? formatLongLine(resolved.node, display || resolved.path.split("/").pop() || "", {
                  human,
                  users: ctx.users,
                })
              : display || baseName(resolved.path)) + "\n";
          return;
        }
        const listing = ctx.vfs.list(path, ctx.identity, ctx.shell.cwd, ctx.shell.home);
        if (paths.length > 1 || display) {
          if (pathIndex > 0) out += "\n";
          out += `${display}:\n`;
        }
        let entries = listing.entries;
        if (!all) entries = entries.filter((entry) => !entry.name.startsWith("."));
        entries.sort((a, b) => a.name.localeCompare(b.name));
        if (all) {
          entries = [
            { name: ".", node: resolved.node },
            { name: "..", node: ctx.vfs.rawResolve(listing.path.replace(/\/[^/]+$/, "") || "/") ?? resolved.node },
            ...entries,
          ];
        }
        if (long) {
          const total = entries.reduce((sum, entry) => {
            const size = entry.node.type === "file" ? fileSize(entry.node) : 4096;
            return sum + Math.ceil(size / 1024) * 4;
          }, 0);
          out += `total ${total}\n`;
          for (const entry of entries) {
            out +=
              formatLongLine(entry.node, entry.name, { human, users: ctx.users }) + "\n";
          }
        } else {
          out += entries.map((entry) => entry.name).join("  ") + "\n";
        }
      } catch (error) {
        hadError = true;
        out +=
          error instanceof VirtualFsError
            ? `ls: cannot access '${path}': ${error.code === "EACCES" ? "Permission denied" : "No such file or directory"}\n`
            : `ls: cannot access '${path}': No such file or directory\n`;
      }
    });
    return { stdout: out, code: hadError ? 2 : 0 };
  },
};

export const cat: Command = {
  name: "cat",
  usage: "cat [-n] [file ...]",
  description: "Concatenate files and print on standard output.",
  run(ctx, args) {
    let numbers = false;
    const files: string[] = [];
    let separator = false;
    for (const arg of args) {
      if (!separator && arg === "--") {
        separator = true;
        continue;
      }
      if (!separator && arg.startsWith("-") && arg.length > 1) {
        if (arg === "-n") {
          numbers = true;
          continue;
        }
        return simpleError(`cat: invalid option -- '${arg.slice(1)}'`);
      }
      files.push(arg);
    }
    const { text, errors } = readInputs(ctx, files, "cat", { numbers });
    return {
      stdout: text,
      stderr: errors.length ? errors.join("\n") + "\n" : "",
      code: errors.length ? 1 : 0,
    };
  },
};

export const touch: Command = {
  name: "touch",
  usage: "touch [--] file ...",
  description: "Create empty files or update timestamps.",
  run(ctx, args) {
    if (args.length === 0) return fail("touch: missing file operand");
    let code = 0;
    let stderr = "";
    for (const file of args) {
      if (file === "--") continue;
      try {
        ctx.vfs.touch(resolvePath(file, ctx.shell.cwd, ctx.shell.home), ctx.identity);
      } catch (error) {
        code = 1;
        stderr += fsFail("touch", file, error).stderr;
      }
    }
    return { stderr, code };
  },
};

export const mkdir: Command = {
  name: "mkdir",
  usage: "mkdir [-p] directory ...",
  description: "Create directories.",
  run(ctx, args) {
    let parents = false;
    const dirs = args.filter((arg) => {
      if (arg === "-p") {
        parents = true;
        return false;
      }
      return true;
    });
    if (dirs.length === 0) return fail("mkdir: missing operand");
    let stderr = "";
    for (const dir of dirs) {
      if (dir === "--") continue;
      try {
        ctx.vfs.mkdir(resolvePath(dir, ctx.shell.cwd, ctx.shell.home), ctx.identity, parents);
      } catch (error) {
        stderr += fsFail("mkdir", dir, error).stderr;
      }
    }
    return { stderr, code: stderr ? 1 : 0 };
  },
};

export const cp: Command = {
  name: "cp",
  usage: "cp [-r] source ... destination",
  description: "Copy files and directories.",
  run(ctx, args) {
    let recursive = false;
    const operands = args.filter((arg) => {
      if (arg === "-r" || arg === "-R" || arg === "-a") {
        recursive = true;
        return false;
      }
      return true;
    });
    if (operands.length < 2) return fail("cp: missing file operand");
    const dest = operands[operands.length - 1];
    const sources = operands.slice(0, -1);
    let stderr = "";
    for (const source of sources) {
      try {
        ctx.vfs.copy(source, dest, ctx.identity, ctx.shell.cwd, ctx.shell.home, recursive);
      } catch (error) {
        stderr += fsFail("cp", source, error).stderr;
      }
    }
    return { stderr, code: stderr ? 1 : 0 };
  },
};

export const mv: Command = {
  name: "mv",
  usage: "mv source ... destination",
  description: "Move or rename files and directories.",
  run(ctx, args) {
    const operands = args.filter((arg) => arg !== "--");
    if (operands.length < 2) return fail("mv: missing file operand");
    const dest = operands[operands.length - 1];
    const sources = operands.slice(0, -1);
    let stderr = "";
    for (const source of sources) {
      try {
        ctx.vfs.move(source, dest, ctx.identity, ctx.shell.cwd, ctx.shell.home);
      } catch (error) {
        stderr += fsFail("mv", source, error).stderr;
      }
    }
    return { stderr, code: stderr ? 1 : 0 };
  },
};

export const rm: Command = {
  name: "rm",
  usage: "rm [-r] [-f] [--] file ...",
  description: "Remove files or directories.",
  run(ctx, args) {
    let recursive = false;
    let force = false;
    const files: string[] = [];
    let separator = false;
    for (const arg of args) {
      if (!separator && arg === "--") {
        separator = true;
        continue;
      }
      if (!separator && arg.startsWith("-") && arg.length > 1) {
        for (const ch of arg.slice(1)) {
          if (ch === "r" || ch === "R") recursive = true;
          else if (ch === "f") force = true;
          else return simpleError(`rm: invalid option -- '${ch}'`);
        }
        continue;
      }
      files.push(arg);
    }
    if (files.length === 0) {
      return force ? { code: 0 } : fail("rm: missing operand");
    }
    let stderr = "";
    for (const file of files) {
      try {
        const resolved = ctx.vfs.resolve(file, ctx.identity, ctx.shell.cwd, ctx.shell.home, {
          followFinal: false,
        });
        if (resolved.node.type === "dir" && !recursive) {
          stderr += `rm: cannot remove '${file}': Is a directory\n`;
          continue;
        }
        ctx.vfs.remove(resolved.path, ctx.identity, recursive);
      } catch (error) {
        if (force && error instanceof VirtualFsError && error.code === "ENOENT") continue;
        if (error instanceof VirtualFsError && error.code === "ENOTEMPTY") {
          stderr += `rm: cannot remove '${file}': Directory not empty\n`;
          continue;
        }
        stderr += fsFail("rm", file, error).stderr;
      }
    }
    return { stderr, code: stderr ? 1 : 0 };
  },
};

function parseCount(args: string[], command: string): { count: number; files: string[]; error?: string } {
  let count = 10;
  const files: string[] = [];
  for (let i = 0; i < args.length; i++) {
    const arg = args[i];
    if (arg === "-n") {
      const value = args[++i];
      if (!value || !/^\d+$/.test(value)) return { count, files, error: `${command}: invalid number of lines` };
      count = Number(value);
      continue;
    }
    if (/^-n\d+$/.test(arg)) {
      count = Number(arg.slice(2));
      continue;
    }
    if (/^-\d+$/.test(arg)) {
      count = Number(arg.slice(1));
      continue;
    }
    files.push(arg);
  }
  return { count, files };
}

export const head: Command = {
  name: "head",
  usage: "head [-n N] [file ...]",
  description: "Output the first part of files.",
  run(ctx, args) {
    const parsed = parseCount(args, "head");
    if (parsed.error) return fail(parsed.error);
    const sources = parsed.files.length ? parsed.files : [""];
    let stdout = "";
    let stderr = "";
    sources.forEach((file, index) => {
      let text: string;
      if (!file) text = ctx.stdin;
      else {
        try {
          const read = ctx.vfs.readFile(file, ctx.identity, ctx.shell.cwd, ctx.shell.home);
          ctx.emit({ type: "file-read", path: read.path });
          text = read.node.content;
        } catch (error) {
          stderr += fsFail("head", file, error).stderr;
          return;
        }
      }
      if (parsed.files.length > 1) {
        if (index > 0) stdout += "\n";
        stdout += `==> ${file} <==\n`;
      }
      const lines = text.split("\n");
      if (lines[lines.length - 1] === "") lines.pop();
      stdout += lines.slice(0, parsed.count).join("\n") + (lines.length ? "\n" : "");
    });
    return { stdout, stderr, code: stderr ? 1 : 0 };
  },
};

export const tail: Command = {
  name: "tail",
  usage: "tail [-n N] [file ...]",
  description: "Output the last part of files.",
  run(ctx, args) {
    const parsed = parseCount(args, "tail");
    if (parsed.error) return fail(parsed.error);
    const sources = parsed.files.length ? parsed.files : [""];
    let stdout = "";
    let stderr = "";
    sources.forEach((file, index) => {
      let text: string;
      if (!file) text = ctx.stdin;
      else {
        try {
          const read = ctx.vfs.readFile(file, ctx.identity, ctx.shell.cwd, ctx.shell.home);
          ctx.emit({ type: "file-read", path: read.path });
          text = read.node.content;
        } catch (error) {
          stderr += fsFail("tail", file, error).stderr;
          return;
        }
      }
      if (parsed.files.length > 1) {
        if (index > 0) stdout += "\n";
        stdout += `==> ${file} <==\n`;
      }
      const lines = text.split("\n");
      if (lines[lines.length - 1] === "") lines.pop();
      stdout += lines.slice(Math.max(0, lines.length - parsed.count)).join("\n") + (lines.length ? "\n" : "");
    });
    return { stdout, stderr, code: stderr ? 1 : 0 };
  },
};

export const wc: Command = {
  name: "wc",
  usage: "wc [-l] [-w] [-c] [file ...]",
  description: "Print newline, word, and byte counts for each file.",
  run(ctx, args) {
    let linesOnly = false;
    let wordsOnly = false;
    let charsOnly = false;
    const files: string[] = [];
    for (const arg of args) {
      if (arg === "-l") linesOnly = true;
      else if (arg === "-w") wordsOnly = true;
      else if (arg === "-c") charsOnly = true;
      else files.push(arg);
    }
    const mode = linesOnly || wordsOnly || charsOnly ? { linesOnly, wordsOnly, charsOnly } : null;
    const results: { name: string; lines: number; words: number; chars: number }[] = [];
    let stderr = "";
    const sources = files.length ? files : [""];
    for (const file of sources) {
      let text: string;
      if (!file) text = ctx.stdin;
      else {
        try {
          const read = ctx.vfs.readFile(file, ctx.identity, ctx.shell.cwd, ctx.shell.home);
          ctx.emit({ type: "file-read", path: read.path });
          text = read.node.content;
        } catch (error) {
          stderr += fsFail("wc", file, error).stderr;
          continue;
        }
      }
      const lines = text === "" ? 0 : text.split("\n").length - (text.endsWith("\n") ? 1 : 0);
      const words = text.trim() === "" ? 0 : text.trim().split(/\s+/).length;
      const chars = new TextEncoder().encode(text).length;
      results.push({ name: files.length ? file : "", lines, words, chars });
    }
    let stdout = "";
    const total = { lines: 0, words: 0, chars: 0 };
    for (const result of results) {
      total.lines += result.lines;
      total.words += result.words;
      total.chars += result.chars;
      const parts = mode
        ? [
            ...(mode.linesOnly ? [result.lines] : []),
            ...(mode.wordsOnly ? [result.words] : []),
            ...(mode.charsOnly ? [result.chars] : []),
          ]
        : [result.lines, result.words, result.chars];
      stdout += parts.map((part) => String(part).padStart(7)).join(" ") + (result.name ? ` ${result.name}` : "") + "\n";
    }
    if (results.length > 1 && files.length > 1) {
      const parts = mode
        ? [
            ...(mode.linesOnly ? [total.lines] : []),
            ...(mode.wordsOnly ? [total.words] : []),
            ...(mode.charsOnly ? [total.chars] : []),
          ]
        : [total.lines, total.words, total.chars];
      stdout += parts.map((part) => String(part).padStart(7)).join(" ") + " total\n";
    }
    return { stdout, stderr, code: stderr ? 1 : 0 };
  },
};

export const echo: Command = {
  name: "echo",
  usage: "echo [-n] [string ...]",
  description: "Display a line of text.",
  run(_ctx, args) {
    let newline = true;
    const values = [...args];
    if (values[0] === "-n") {
      newline = false;
      values.shift();
    }
    return ok(values.join(" ") + (newline ? "\n" : ""));
  },
};

export const clear: Command = {
  name: "clear",
  usage: "clear",
  description: "Clear the terminal screen.",
  run() {
    return { clear: true, code: 0 };
  },
};

export const exit: Command = {
  name: "exit",
  usage: "exit",
  description: "Close the SSH session.",
  run() {
    return { stdout: "logout\n", disconnect: true, code: 0 };
  },
};

export const help: Command = {
  name: "help",
  usage: "help [command]",
  description: "Show the command reference.",
  run(ctx, args) {
    if (args.length > 0) {
      const command = ctx.registry[args[0]];
      if (!command) return simpleError(`bash: help: no help topics match '${args[0]}'`);
      return ok(
        `${command.name} — ${command.description}\n\nUsage: ${command.usage}\n`,
      );
    }
    const names = Object.keys(ctx.registry).sort();
    const groups: [string, string[]][] = [
      ["NAVIGATION", ["pwd", "cd", "ls", "find"]],
      ["FILES", ["cat", "touch", "mkdir", "cp", "mv", "rm", "head", "tail", "wc", "md5sum", "stat", "file", "chmod", "chown"]],
      ["TEXT", ["grep", "sort", "uniq", "cut", "sed", "echo", "xxd"]],
      ["SYSTEM", ["whoami", "id", "groups", "getent", "uname", "hostname", "ps", "env", "export", "history"]],
      ["ADMIN", ["systemctl", "journalctl", "crontab"]],
      ["NETWORK", ["ip", "ss", "dig", "curl"]],
      ["ARCHIVES / GIT", ["tar", "gzip", "git"]],
      ["SESSION", ["clear", "help", "man", "exit"]],
    ];
    let out = "TILDE shell — supported commands\n\n";
    for (const [title, cmds] of groups) {
      out += `${title}\n  ${cmds.filter((name) => names.includes(name)).join("  ")}\n\n`;
    }
    out += "Use `man <command>` for usage. Unsupported GNU options return explicit errors.\n";
    return ok(out);
  },
};

export const man: Command = {
  name: "man",
  usage: "man command",
  description: "Display the manual page for a command.",
  run(ctx, args) {
    if (args.length === 0) return fail("What manual page do you want?");
    const name = args[0];
    const command = ctx.registry[name];
    if (!command) return simpleError(`No manual entry for ${name}`);
    return ok(
      `${name.toUpperCase()}(1)\n\nNAME\n    ${name} — ${command.description}\n\nSYNOPSIS\n    ${command.usage}\n\nTILDE provides a simulated subset of GNU/Linux userland.\n`,
    );
  },
};

export const history: Command = {
  name: "history",
  usage: "history",
  description: "Display the command history list.",
  run(ctx) {
    return ok(
      ctx.shell.history
        .map((line, index) => `${String(index + 1).padStart(5)}  ${line}`)
        .join("\n") + (ctx.shell.history.length ? "\n" : ""),
    );
  },
};

export const env: Command = {
  name: "env",
  usage: "env",
  description: "Print the environment.",
  run(ctx) {
    return ok(
      Object.keys(ctx.shell.env)
        .sort()
        .map((key) => `${key}=${ctx.shell.env[key]}`)
        .join("\n") + "\n",
    );
  },
};

export const exportCommand: Command = {
  name: "export",
  usage: "export [NAME=value ...]",
  description: "Set environment variables.",
  run(ctx, args) {
    if (args.length === 0) {
      return ok(
        Object.keys(ctx.shell.env)
          .sort()
          .map((key) => `declare -x ${key}="${ctx.shell.env[key]}"`)
          .join("\n") + "\n",
      );
    }
    for (const arg of args) {
      const match = /^([A-Za-z_][A-Za-z0-9_]*)=(.*)$/.exec(arg);
      if (!match) return simpleError(`bash: export: \`${arg}': not a valid identifier`);
      ctx.shell.env[match[1]] = match[2];
    }
    return ok();
  },
};

export const which: Command = {
  name: "which",
  usage: "which command ...",
  description: "Locate a command.",
  run(ctx, args) {
    let stdout = "";
    let code = 0;
    for (const name of args) {
      if (ctx.registry[name]) stdout += `/usr/bin/${name}\n`;
      else code = 1;
    }
    return { stdout, code };
  },
};
