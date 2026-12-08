import type { Command, CommandContext } from "../shell/ExecutionContext";
import { fail, ok } from "../shell/ExecutionContext";
import type { ArchiveData, TarEntry, VFileNode } from "../../types/filesystem";
import { baseName, normalizePath, parentPath } from "../filesystem/PathResolver";
import { describeFile } from "./search";
import { simpleError } from "./helpers";
import { VirtualFsError } from "../filesystem/VirtualFileSystem";

function archiveFromNode(node: VFileNode): ArchiveData | undefined {
  return node.archive;
}

function resolveArchive(ctx: CommandContext, file: string): { node: VFileNode; path: string } {
  const read = ctx.vfs.readFile(file, ctx.identity, ctx.shell.cwd, ctx.shell.home);
  return read;
}

function entryName(entry: TarEntry): string {
  return entry.directory && !entry.name.endsWith("/") ? entry.name + "/" : entry.name;
}

function extractEntries(
  ctx: CommandContext,
  entries: TarEntry[],
  destination: string,
): string[] {
  const extracted: string[] = [];
  const root = ctx.vfs.identityFor("root");
  for (const entry of entries) {
    const clean = normalizePath(entry.name.replace(/^\.\//, ""));
    if (clean.startsWith("..") || clean.startsWith("/")) continue;
    const target = destination === "/" ? `/${clean}` : `${destination}/${clean}`;
    if (entry.directory || entry.name.endsWith("/")) {
      try {
        ctx.vfs.mkdir(target, ctx.identity, true);
      } catch {
        /* directory already extracted */
      }
      extracted.push(target);
      continue;
    }
    const parent = parentPath(target);
    try {
      ctx.vfs.mkdir(parent, ctx.identity, true);
    } catch {
      /* exists */
    }
    let node;
    try {
      node = ctx.vfs.createFile(target, entry.content ?? "", ctx.identity, {
        owner: ctx.identity.name,
        group: ctx.users.primaryGroupName(ctx.user.name),
        mode: entry.mode ?? 0o644,
      });
    } catch (error) {
      if (error instanceof VirtualFsError && error.code === "EEXIST") {
        const existing = ctx.vfs.rawNode(target);
        if (existing && existing.type === "file") {
          existing.content = entry.content ?? "";
          existing.archive = entry.archive;
          node = existing;
        } else {
          throw error;
        }
      } else throw error;
    }
    if (entry.archive && node) node.archive = entry.archive;
    ctx.emit({ type: "extracted", path: target });
    extracted.push(target);
  }
  void root;
  return extracted;
}

export const tar: Command = {
  name: "tar",
  usage: "tar -tf|-xf file.tar[.gz] [-C directory]",
  description: "Inspect and extract tar archives.",
  run(ctx, args) {
    let list = false;
    let extract = false;
    let gzip = false;
    let destination = "";
    let archiveFile: string | undefined;
    for (let i = 0; i < args.length; i++) {
      const arg = args[i];
      if (arg === "-C" || arg === "--directory") {
        destination = args[++i] ?? "";
        continue;
      }
      if (arg.startsWith("-") && arg.length > 1) {
        for (const ch of arg.slice(1)) {
          if (ch === "t") list = true;
          else if (ch === "x") extract = true;
          else if (ch === "z") gzip = true;
          else if (ch === "f" || ch === "v" || ch === "p") continue;
          else return simpleError(`tar: invalid option -- '${ch}'`);
        }
        continue;
      }
      if (!archiveFile) archiveFile = arg;
      else if (!destination) destination = arg;
    }
    if (!archiveFile) return fail("tar: You must specify one of the '-Acdtrux' options");
    if (!list && !extract) return fail("tar: You must specify one of the '-Acdtrux' options");

    let node: VFileNode;
    try {
      node = resolveArchive(ctx, archiveFile).node;
    } catch (error) {
      return simpleError(`tar: ${archiveFile}: Cannot open: No such file or directory`);
    }
    let archive = archiveFromNode(node);
    if (archive && archive.kind === "gzip" && (gzip || archive.inner?.kind === "tar")) {
      if (!gzip) {
        return simpleError(
          `gzip: ${archiveFile}: decompression failed — decompress the outer layer first (gzip -d)`,
        );
      }
      archive = archive.inner;
    }
    if (!archive || archive.kind !== "tar") {
      return simpleError(`tar: ${archiveFile}: This does not look like a tar archive`);
    }

    if (list) {
      let out = "";
      for (const entry of archive.entries) out += entryName(entry) + "\n";
      return ok(out);
    }

    const cwd = ctx.shell.cwd;
    let dest = cwd;
    if (destination) {
      try {
        const resolved = ctx.vfs.resolve(destination, ctx.identity, cwd, ctx.shell.home);
        if (resolved.node.type !== "dir") return simpleError(`tar: ${destination}: Not a directory`);
        dest = resolved.path;
      } catch {
        return simpleError(`tar: ${destination}: Cannot open: No such file or directory`);
      }
    }
    try {
      extractEntries(ctx, archive.entries, dest);
    } catch (error) {
      return simpleError(`tar: ${archiveFile}: Cannot extract: ${error instanceof Error ? error.message : "error"}`);
    }
    return ok();
  },
};

function stripGz(name: string): string | undefined {
  if (name.endsWith(".gz")) return name.slice(0, -3);
  if (name.endsWith(".tgz")) return name.slice(0, -4) + ".tar";
  return undefined;
}

export const gzip: Command = {
  name: "gzip",
  usage: "gzip [-d] [-k] [-c] file",
  description: "Compress or decompress files.",
  run(ctx, args) {
    let decompress = false;
    let keep = false;
    let toStdout = false;
    const files: string[] = [];
    for (const arg of args) {
      if (arg === "-d" || arg === "--decompress") decompress = true;
      else if (arg === "-k" || arg === "--keep") keep = true;
      else if (arg === "-c" || arg === "--stdout") toStdout = true;
      else if (arg.startsWith("-") && arg.length > 1) return simpleError(`gzip: invalid option -- '${arg.slice(1)}'`);
      else files.push(arg);
    }
    if (files.length === 0) return fail("gzip: compressed data not written to a terminal. Use -c.");
    let stderr = "";
    for (const file of files) {
      let entry: { node: VFileNode; path: string };
      try {
        entry = resolveArchive(ctx, file);
      } catch {
        stderr += `gzip: ${file}: No such file or directory\n`;
        continue;
      }
      const archive = entry.node.archive;
      if (decompress) {
        if (!archive || archive.kind !== "gzip") {
          stderr += `gzip: ${file}: not in gzip format\n`;
          continue;
        }
        if (toStdout) {
          if (archive.inner?.kind === "tar") {
            return simpleError(`gzip: ${file}: use tar to read the compressed tar archive`);
          }
          return ok(entry.node.content);
        }
        const outputName = stripGz(entry.path) ?? entry.path.replace(/\.[^.]+$/, "");
        if (outputName === entry.path) {
          stderr += `gzip: ${file}: unknown suffix -- ignored\n`;
          continue;
        }
        const parent = parentPath(entry.path);
        const output = `${parent === "/" ? "" : parent}/${baseName(outputName)}`;
        try {
          const created = ctx.vfs.createFile(output, archive.inner ? "" : entry.node.content, ctx.identity, {
            mode: 0o644,
          });
          if (archive.inner) created.archive = archive.inner;
          ctx.emit({ type: "extracted", path: output });
          if (!keep) ctx.vfs.remove(entry.path, ctx.identity);
        } catch (error) {
          stderr += `gzip: ${output}: ${error instanceof Error ? error.message : "error"}\n`;
        }
      } else {
        if (archive) {
          stderr += `gzip: ${file} already has ${describeFile(entry.node)} -- ignored\n`;
          continue;
        }
        const output = `${entry.path}.gz`;
        try {
          const created = ctx.vfs.createFile(output, entry.node.content, ctx.identity, { mode: 0o644 });
          created.archive = { kind: "gzip" };
          created.size = Math.max(20, Math.ceil(new TextEncoder().encode(entry.node.content).length / 2));
          if (!keep) ctx.vfs.remove(entry.path, ctx.identity);
        } catch {
          stderr += `gzip: ${output}: cannot create file\n`;
        }
      }
    }
    return { stderr, code: stderr ? 1 : 0 };
  },
};

export const gunzip: Command = {
  name: "gunzip",
  usage: "gunzip file.gz",
  description: "Decompress gzip files (alias for gzip -d).",
  run(ctx, args) {
    return gzip.run(ctx, ["-d", ...args]);
  },
};
