import type { VNode } from "../../types/filesystem";
import type { Identity } from "../../types/user";

export type PermissionAction = "r" | "w" | "x";

export function checkPermission(node: VNode, identity: Identity, action: PermissionAction): boolean {
  if (identity.name === "root") return true;
  const bit = action === "r" ? 4 : action === "w" ? 2 : 1;
  const isOwner = node.owner === identity.name;
  const isGroup = identity.groupNames.includes(node.group);
  const chunkShift = isOwner ? 6 : isGroup ? 3 : 0;
  const bits = (node.mode >> chunkShift) & 7;
  return (bits & bit) !== 0;
}

export function canRead(node: VNode, identity: Identity): boolean {
  return checkPermission(node, identity, "r");
}

export function canWrite(node: VNode, identity: Identity): boolean {
  return checkPermission(node, identity, "w");
}

export function canExecute(node: VNode, identity: Identity): boolean {
  return checkPermission(node, identity, "x");
}

export function modeToString(mode: number): string {
  let out = "";
  for (let group = 2; group >= 0; group--) {
    const bits = (mode >> (group * 3)) & 7;
    out += bits & 4 ? "r" : "-";
    out += bits & 2 ? "w" : "-";
    out += bits & 1 ? "x" : "-";
  }
  return out;
}

export function parseSymbolicMode(current: number, spec: string): number {
  let mode = current;
  for (const clause of spec.split(",")) {
    const m = /^([ugoa]*)([+\-=])([rwx]*)$/.exec(clause);
    if (!m) continue;
    const who = m[1] || "a";
    const op = m[2];
    let value = 0;
    for (const ch of m[3]) value |= ch === "r" ? 4 : ch === "w" ? 2 : 1;
    const targets: number[] = [];
    if (who.includes("u") || who.includes("a")) targets.push(6);
    if (who.includes("g") || who.includes("a")) targets.push(3);
    if (who.includes("o") || who.includes("a")) targets.push(0);
    for (const shift of targets) {
      const mask = 7 << shift;
      if (op === "=") mode = (mode & ~mask) | (value << shift);
      else if (op === "+") mode |= value << shift;
      else mode &= ~(value << shift);
    }
  }
  return mode;
}
