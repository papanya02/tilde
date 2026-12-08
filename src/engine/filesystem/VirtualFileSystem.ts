import type { SerializedFs, VDirNode, VFileNode, VNode } from "../../types/filesystem";
import type { Identity } from "../../types/user";
import { canExecute, canRead, canWrite } from "./Permissions";
import { baseName, joinPath, normalizePath, parentPath } from "./PathResolver";
import { UserManager } from "../users/UserManager";

export class VirtualFsError extends Error {
  constructor(
    public code: "ENOENT" | "EACCES" | "ENOTDIR" | "EISDIR" | "EEXIST" | "ENOTEMPTY" | "ELOOP",
    public path: string,
  ) {
    super(code);
    this.name = "VirtualFsError";
  }
}

export function fsErrorMessage(code: VirtualFsError["code"]): string {
  switch (code) {
    case "ENOENT":
      return "No such file or directory";
    case "EACCES":
      return "Permission denied";
    case "ENOTDIR":
      return "Not a directory";
    case "EISDIR":
      return "Is a directory";
    case "EEXIST":
      return "File exists";
    case "ENOTEMPTY":
      return "Directory not empty";
    case "ELOOP":
      return "Too many levels of symbolic links";
  }
}

export interface Resolved {
  path: string;
  node: VNode;
}

export function fileSize(node: VFileNode): number {
  if (node.size !== undefined) return node.size;
  return new TextEncoder().encode(node.content).length;
}

export function isDir(node: VNode): node is VDirNode {
  return node.type === "dir";
}

export class VirtualFileSystem {
  root: VDirNode;

  constructor(root: VDirNode, public users: UserManager) {
    this.root = root;
  }

  static fromJSON(json: SerializedFs | string, users: UserManager): VirtualFileSystem {
    const data = typeof json === "string" ? (JSON.parse(json) as SerializedFs) : json;
    return new VirtualFileSystem(data, users);
  }

  toJSON(): SerializedFs {
    return this.root;
  }

  serialize(): string {
    return JSON.stringify(this.root);
  }

  identityFor(name: string): Identity {
    const user = this.users.getUser(name);
    if (!user) {
      return { name, uid: 65534, gid: 65534, groupNames: ["nogroup"] };
    }
    return this.users.identity(user);
  }

  /** Resolve a path with traversal permission checks. */
  resolve(
    input: string,
    identity: Identity,
    cwd = "/",
    home = "/",
    options: { followFinal?: boolean; allowMissing?: boolean } = {},
  ): Resolved {
    const path = normalizePath(
      input.startsWith("/") ? input : `${cwd === "/" ? "" : cwd}/${input}` || "/",
    );
    const followFinal = options.followFinal !== false;
    const node = this.lookupInternal(path, identity, followFinal, 0, home);
    if (!node) throw new VirtualFsError("ENOENT", path === "" ? "/" : path);
    return { path: path === "" ? "/" : path, node };
  }

  /** Resolve without checking permissions (used by system validators only). */
  rawResolve(path: string): VNode | undefined {
    return this.rawResolveInner(normalizePath(path), 0);
  }

  private rawResolveInner(path: string, depth: number): VNode | undefined {
    if (depth > 12) return undefined;
    const parts = normalizePath(path).split("/").filter(Boolean);
    let node: VNode = this.root;
    let currentPath = "/";
    for (let i = 0; i < parts.length; i++) {
      if (node.type !== "dir") return undefined;
      const next: VNode | undefined = (node as VDirNode).children[parts[i]];
      if (!next) return undefined;
      if (next.type === "symlink") {
        const target = next.target.startsWith("/")
          ? next.target
          : joinPath(currentPath, next.target);
        const rest = parts.slice(i + 1).join("/");
        return this.rawResolveInner(rest ? `${target}/${rest}` : target, depth + 1);
      }
      node = next;
      currentPath = joinPath(currentPath, parts[i]);
    }
    return node;
  }

  private lookupInternal(
    path: string,
    identity: Identity,
    followFinal: boolean,
    depth: number,
    home: string,
  ): VNode {
    if (depth > 12) throw new VirtualFsError("ELOOP", path);
    const parts = normalizePath(path).split("/").filter(Boolean);
    let node: VNode = this.root;
    let currentPath = "/";
    for (let i = 0; i < parts.length; i++) {
      if (node.type !== "dir") throw new VirtualFsError("ENOTDIR", currentPath);
      if (!canExecute(node, identity)) throw new VirtualFsError("EACCES", currentPath);
      const part = parts[i];
      const child: VNode | undefined = (node as VDirNode).children[part];
      if (!child) throw new VirtualFsError("ENOENT", joinPath(currentPath, part));
      const isFinal = i === parts.length - 1;
      if (child.type === "symlink" && (followFinal || !isFinal)) {
        const targetPath = child.target.startsWith("/")
          ? child.target
          : joinPath(currentPath, child.target);
        const rest = parts.slice(i + 1).join("/");
        const full = rest ? `${targetPath}/${rest}` : targetPath;
        return this.lookupInternal(normalizePath(full), identity, followFinal, depth + 1, home);
      }
      node = child;
      currentPath = joinPath(currentPath, part);
    }
    return node;
  }

  /** Read raw file content without access checks. */
  readRaw(path: string): string | undefined {
    const node = this.rawResolve(path);
    return node && node.type === "file" ? node.content : undefined;
  }

  rawNode(path: string): VNode | undefined {
    return this.rawResolve(path);
  }

  requireFile(resolved: Resolved, identity: Identity): VFileNode {
    if (resolved.node.type === "dir") throw new VirtualFsError("EISDIR", resolved.path);
    if (resolved.node.type === "symlink") throw new VirtualFsError("ENOENT", resolved.path);
    if (!canRead(resolved.node, identity)) throw new VirtualFsError("EACCES", resolved.path);
    return resolved.node;
  }

  readFile(
    input: string,
    identity: Identity,
    cwd = "/",
    home = "/",
  ): { path: string; node: VFileNode } {
    const resolved = this.resolve(input, identity, cwd, home);
    if (resolved.node.type === "dir") throw new VirtualFsError("EISDIR", resolved.path);
    if (resolved.node.type === "symlink") throw new VirtualFsError("ENOENT", resolved.path);
    if (!canRead(resolved.node, identity)) throw new VirtualFsError("EACCES", resolved.path);
    return { path: resolved.path, node: resolved.node };
  }

  list(
    input: string,
    identity: Identity,
    cwd = "/",
    home = "/",
  ): { path: string; node: VDirNode; entries: { name: string; node: VNode }[] } {
    const resolved = this.resolve(input, identity, cwd, home);
    if (resolved.node.type !== "dir") throw new VirtualFsError("ENOTDIR", resolved.path);
    if (!canRead(resolved.node, identity)) throw new VirtualFsError("EACCES", resolved.path);
    if (!canExecute(resolved.node, identity)) throw new VirtualFsError("EACCES", resolved.path);
    const entries = Object.entries(resolved.node.children).map(([name, node]) => ({ name, node }));
    return { path: resolved.path, node: resolved.node, entries };
  }

  private parentForWrite(
    path: string,
    identity: Identity,
    home: string,
  ): { parent: VDirNode; name: string } {
    const normalized = normalizePath(path);
    const parent = parentPath(normalized);
    const name = baseName(normalized);
    if (!name || normalized === "/") throw new VirtualFsError("EACCES", normalized);
    const resolvedParent = this.resolve(parent, identity, "/", home);
    if (resolvedParent.node.type !== "dir") throw new VirtualFsError("ENOTDIR", parent);
    if (!canWrite(resolvedParent.node, identity) || !canExecute(resolvedParent.node, identity)) {
      throw new VirtualFsError("EACCES", parent);
    }
    return { parent: resolvedParent.node, name };
  }

  writeFile(
    path: string,
    content: string,
    identity: Identity,
    options: { append?: boolean; mode?: number } = {},
  ): VFileNode {
    const existing = (() => {
      try {
        return this.resolve(path, identity, "/", "/", { followFinal: false });
      } catch {
        return undefined;
      }
    })();
    if (existing && existing.node.type === "dir") throw new VirtualFsError("EISDIR", existing.path);
    if (existing && existing.node.type === "file") {
      if (!canWrite(existing.node, identity)) throw new VirtualFsError("EACCES", existing.path);
      existing.node.content = options.append
        ? existing.node.content + content
        : content;
      existing.node.size = undefined;
      existing.node.mtime = Date.now();
      return existing.node;
    }
    const { parent, name } = this.parentForWrite(path, identity, "/");
    const node: VFileNode = {
      type: "file",
      name,
      content,
      owner: identity.name,
      group: this.users.primaryGroupName(identity.name),
      mode: options.mode ?? 0o644,
      mtime: Date.now(),
    };
    parent.children[name] = node;
    return node;
  }

  createFile(
    path: string,
    content: string,
    identity: Identity,
    meta: { owner?: string; group?: string; mode?: number } = {},
  ): VFileNode {
    const { parent, name } = this.parentForWrite(path, identity, "/");
    const node: VFileNode = {
      type: "file",
      name,
      content,
      owner: meta.owner ?? identity.name,
      group: meta.group ?? this.users.primaryGroupName(identity.name),
      mode: meta.mode ?? 0o644,
      mtime: Date.now(),
    };
    parent.children[name] = node;
    return node;
  }

  mkdir(path: string, identity: Identity, recursive = false): VDirNode {
    const normalized = normalizePath(path);
    if (recursive) {
      const parts = normalized.split("/").filter(Boolean);
      let current: VDirNode = this.root;
      let currentPath = "/";
      for (const part of parts) {
        const next = current.children[part];
        if (next) {
          if (next.type !== "dir") throw new VirtualFsError("ENOTDIR", joinPath(currentPath, part));
          current = next;
        } else {
          if (!canWrite(current, identity) || !canExecute(current, identity)) {
            throw new VirtualFsError("EACCES", currentPath);
          }
          const dir: VDirNode = {
            type: "dir",
            name: part,
            children: {},
            owner: identity.name,
            group: this.users.primaryGroupName(identity.name),
            mode: 0o755,
            mtime: Date.now(),
          };
          current.children[part] = dir;
          current = dir;
        }
        currentPath = joinPath(currentPath, part);
      }
      return current;
    }
    const { parent, name } = this.parentForWrite(normalized, identity, "/");
    if (parent.children[name]) throw new VirtualFsError("EEXIST", normalized);
    const dir: VDirNode = {
      type: "dir",
      name,
      children: {},
      owner: identity.name,
      group: this.users.primaryGroupName(identity.name),
      mode: 0o755,
      mtime: Date.now(),
    };
    parent.children[name] = dir;
    return dir;
  }

  touch(path: string, identity: Identity): VFileNode {
    try {
      const resolved = this.resolve(path, identity, "/", "/");
      if (resolved.node.type !== "file") throw new VirtualFsError("EISDIR", resolved.path);
      resolved.node.mtime = Date.now();
      return resolved.node;
    } catch (error) {
      if (error instanceof VirtualFsError && error.code === "ENOENT") {
        return this.createFile(path, "", identity);
      }
      throw error;
    }
  }

  remove(path: string, identity: Identity, recursive = false): void {
    const resolved = this.resolve(path, identity, "/", "/", { followFinal: false });
    const normalized = resolved.path;
    if (normalized === "/") throw new VirtualFsError("EACCES", "/");
    const { parent, name } = this.parentForWrite(normalized, identity, "/");
    const node = parent.children[name];
    if (!node) throw new VirtualFsError("ENOENT", normalized);
    if (node.type === "dir") {
      if (!recursive && Object.keys(node.children).length > 0) {
        throw new VirtualFsError("ENOTEMPTY", normalized);
      }
      delete parent.children[name];
      return;
    }
    delete parent.children[name];
  }

  chmod(path: string, identity: Identity, mode: number): void {
    const resolved = this.resolve(path, identity, "/", "/");
    if (identity.name !== "root" && resolved.node.owner !== identity.name) {
      throw new VirtualFsError("EACCES", resolved.path);
    }
    resolved.node.mode = mode & 0o777;
  }

  chown(path: string, identity: Identity, owner?: string, group?: string): void {
    if (identity.name !== "root") throw new VirtualFsError("EACCES", path);
    const resolved = this.resolve(path, identity, "/", "/");
    if (owner) resolved.node.owner = owner;
    if (group) resolved.node.group = group;
  }

  copy(
    source: string,
    dest: string,
    identity: Identity,
    cwd: string,
    home: string,
    recursive = false,
  ): string {
    const src = this.resolve(source, identity, cwd, home);
    if (src.node.type === "dir" && !recursive) {
      throw new VirtualFsError("EISDIR", src.path);
    }
    let target = normalizePath(dest.startsWith("/") ? dest : `${cwd}/${dest}`);
    const destNode = this.rawResolve(target);
    if (destNode && destNode.type === "dir") {
      target = joinPath(target, baseName(src.path));
    }
    const existed = this.rawResolve(target);
    if (existed) {
      if (!canWrite(existed, identity)) throw new VirtualFsError("EACCES", target);
      const existingParent = this.rawParentChildren(target);
      if (existingParent) delete existingParent[baseName(target)];
    }
    const parentInfo = this.parentForWrite(target, identity, home);
    const clone = this.cloneNode(src.node, identity);
    parentInfo.parent.children[parentInfo.name] = clone;
    clone.name = parentInfo.name;
    return target;
  }

  private rawParentChildren(path: string): Record<string, VNode> | undefined {
    const parent = this.rawResolve(parentPath(path));
    return parent && parent.type === "dir" ? parent.children : undefined;
  }

  private cloneNode(node: VNode, identity: Identity): VNode {
    if (node.type === "dir") {
      const dir: VDirNode = {
        ...node,
        children: {},
        owner: identity.name,
        group: this.users.primaryGroupName(identity.name),
      };
      for (const [name, child] of Object.entries(node.children)) {
        const copy = this.cloneNode(child, identity);
        copy.name = name;
        dir.children[name] = copy;
      }
      return dir;
    }
    if (node.type === "file") {
      return {
        ...node,
        content: node.content,
        archive: node.archive ? JSON.parse(JSON.stringify(node.archive)) : undefined,
        owner: identity.name,
        group: this.users.primaryGroupName(identity.name),
      };
    }
    return { ...node };
  }

  move(source: string, dest: string, identity: Identity, cwd: string, home: string): string {
    const src = this.resolve(source, identity, cwd, home, { followFinal: false });
    let target = normalizePath(dest.startsWith("/") ? dest : `${cwd}/${dest}`);
    const destNode = this.rawResolve(target);
    if (destNode && destNode.type === "dir") target = joinPath(target, baseName(src.path));
    const targetExists = this.rawResolve(target);
    const parentInfo = this.parentForWrite(target, identity, home);
    if (targetExists && !canWrite(targetExists, identity)) {
      throw new VirtualFsError("EACCES", target);
    }
    const srcParent = this.rawParentChildren(src.path);
    if (!srcParent) throw new VirtualFsError("ENOENT", src.path);
    const node = srcParent[baseName(src.path)];
    if (!canWrite(this.rawResolve(parentPath(src.path))!, identity)) {
      throw new VirtualFsError("EACCES", src.path);
    }
    delete srcParent[baseName(src.path)];
    if (targetExists) delete parentInfo.parent.children[parentInfo.name];
    node.name = parentInfo.name;
    parentInfo.parent.children[parentInfo.name] = node;
    return target;
  }

  exists(path: string): boolean {
    return this.rawResolve(path) !== undefined;
  }

  walk(
    path: string,
    identity: Identity,
    cwd: string,
    home: string,
    visitor: (node: VNode, fullPath: string) => void,
  ): void {
    const start = this.resolve(path, identity, cwd, home);
    const visit = (node: VNode, fullPath: string) => {
      if (node.type === "dir") {
        if (!canRead(node, identity) || !canExecute(node, identity)) {
          if (fullPath !== start.path) return;
        }
        visitor(node, fullPath);
        for (const [name, child] of Object.entries(node.children).sort(([a], [b]) =>
          a.localeCompare(b),
        )) {
          visit(child, joinPath(fullPath, name));
        }
      } else {
        visitor(node, fullPath);
      }
    };
    visit(start.node, start.path);
  }
}
