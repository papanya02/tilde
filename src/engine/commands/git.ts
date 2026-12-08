import type { Command, CommandContext } from "../shell/ExecutionContext";
import { fail, ok } from "../shell/ExecutionContext";
import type { GitCommit, GitRepo } from "../../types/system";
import { joinPath } from "../filesystem/PathResolver";

function findRepo(ctx: CommandContext): GitRepo | undefined {
  const cwd = ctx.shell.cwd;
  return ctx.system.gitRepos
    .filter((repo) => cwd === repo.path || cwd.startsWith(repo.path + "/"))
    .sort((a, b) => b.path.length - a.path.length)[0];
}

function short(sha: string): string {
  return sha.slice(0, 7);
}

function resolveCommit(repo: GitRepo, ref: string | undefined): GitCommit | undefined {
  if (!ref || ref === "HEAD") return repo.commits[0];
  if (ref.startsWith("HEAD~")) {
    const offset = Number(ref.slice(5)) || 0;
    return repo.commits[offset];
  }
  return repo.commits.find((commit) => commit.sha.startsWith(ref));
}

function commitHeader(commit: GitCommit): string {
  return (
    `commit ${commit.sha}\n` +
    `Author: ${commit.author} <${commit.email}>\n` +
    `Date:   ${commit.date}\n\n` +
    `    ${commit.message}\n`
  );
}

function renderDiff(commit: GitCommit): string {
  let out = "";
  for (const change of commit.changes) {
    out += `\ndiff --git a/${change.path} b/${change.path}\n`;
    out += `index ${short(commit.sha)}..${short(commit.sha)} 100644\n`;
    out += change.before !== undefined ? `--- a/${change.path}\n` : `--- /dev/null\n`;
    out += change.after !== undefined ? `+++ b/${change.path}\n` : `+++ /dev/null\n`;
    const beforeLines = (change.before ?? "").split("\n");
    const afterLines = (change.after ?? "").split("\n");
    if (beforeLines[beforeLines.length - 1] === "") beforeLines.pop();
    if (afterLines[afterLines.length - 1] === "") afterLines.pop();
    out += `@@ -1,${beforeLines.length} +1,${afterLines.length} @@\n`;
    for (const line of beforeLines) out += `-${line}\n`;
    for (const line of afterLines) out += `+${line}\n`;
  }
  return out;
}

export const git: Command = {
  name: "git",
  usage: "git status | git log | git show [commit[:path]] | git diff",
  description: "Inspect the simulated read-only Git repository.",
  run(ctx, args) {
    const repo = findRepo(ctx);
    if (!repo) {
      return simpleFatal("fatal: not a git repository (or any of the parent directories): .git");
    }
    const verb = args[0];
    if (!verb) return fail("usage: git <command> [<args>]");
    if (verb === "status") {
      return ok(
        `On branch ${repo.branch}\n` +
          `Your branch is up to date with 'origin/${repo.branch}'.\n\n` +
          `nothing to commit, working tree clean\n`,
      );
    }
    if (verb === "log") {
      const oneline = args.includes("--oneline");
      let out = "";
      for (const commit of repo.commits) {
        if (oneline) out += `${short(commit.sha)} ${commit.message}\n`;
        else out += commitHeader(commit) + "\n";
      }
      return ok(out);
    }
    if (verb === "show") {
      const target = args[1];
      if (target && target.includes(":")) {
        const [ref, ...pathParts] = target.split(":");
        const path = pathParts.join(":");
        const commit = resolveCommit(repo, ref);
        if (!commit) return simpleFatal(`fatal: ambiguous argument '${ref}': unknown revision`);
        const content = commit.snapshot[path];
        if (content === undefined) {
          return simpleFatal(`fatal: path '${path}' does not exist in '${ref}'`);
        }
        ctx.emit({ type: "git-show", commit: commit.sha, path });
        return ok(content);
      }
      const commit = resolveCommit(repo, target);
      if (!commit) return simpleFatal(`fatal: ambiguous argument '${target}': unknown revision`);
      ctx.emit({ type: "git-show", commit: commit.sha });
      return ok(commitHeader(commit) + renderDiff(commit));
    }
    if (verb === "diff") {
      return ok("");
    }
    if (verb === "branch") {
      return ok(`* ${repo.branch}\n`);
    }
    if (verb === "rev-parse") {
      return ok(`${repo.commits[0]?.sha ?? ""}\n`);
    }
    return simpleFatal(`git: '${verb}' is not a git command. See 'git --help'.`);
  },
};

function simpleFatal(message: string) {
  return { stderr: message + "\n", code: 128 };
}

void joinPath;
