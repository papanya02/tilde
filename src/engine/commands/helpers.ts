import type { VNode } from "../../types/filesystem";
import type { CommandResult } from "../shell/ExecutionContext";
import { fileSize, fsErrorMessage, VirtualFsError } from "../filesystem/VirtualFileSystem";
import { modeToString } from "../filesystem/Permissions";

export function fsFail(command: string, displayPath: string, error: unknown): CommandResult {
  if (error instanceof VirtualFsError) {
    return {
      stderr: `${command}: ${displayPath}: ${fsErrorMessage(error.code)}\n`,
      code: 1,
    };
  }
  return {
    stderr: `${command}: ${displayPath}: ${error instanceof Error ? error.message : "error"}\n`,
    code: 1,
  };
}

export function simpleError(message: string): CommandResult {
  return { stderr: message.endsWith("\n") ? message : `${message}\n`, code: 1 };
}

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

export function formatLsDate(mtime: number | undefined): string {
  const date = new Date(mtime ?? Date.UTC(2026, 11, 7, 22, 14, 0));
  const month = MONTHS[date.getUTCMonth()];
  const day = String(date.getUTCDate()).padStart(2, "0");
  const hh = String(date.getUTCHours()).padStart(2, "0");
  const mm = String(date.getUTCMinutes()).padStart(2, "0");
  return `${month} ${day} ${hh}:${mm}`;
}

export function humanSize(bytes: number): string {
  if (bytes < 1024) return String(bytes);
  const units = ["K", "M", "G", "T"];
  let value = bytes;
  let unit = "";
  for (const u of units) {
    value /= 1024;
    unit = u;
    if (value < 1024) break;
  }
  return `${value >= 10 ? value.toFixed(0) : value.toFixed(1)}${unit}`;
}

export function nodeTypeChar(node: VNode): string {
  if (node.type === "dir") return "d";
  if (node.type === "symlink") return "l";
  return "-";
}

export function formatLongLine(
  node: VNode,
  name: string,
  opts: { human: boolean; users: { uidFor(name: string): number } },
): string {
  const mode = modeToString(node.mode);
  const owner = node.owner.padEnd(8);
  const group = node.group.padEnd(8);
  const size = node.type === "dir" ? 4096 : node.type === "file" ? fileSize(node) : node.target.length;
  const sizeText = (opts.human ? humanSize(size) : String(size)).padStart(6);
  const suffix = node.type === "symlink" ? `${name} -> ${node.target}` : name;
  return `${nodeTypeChar(node)}${mode} 1 ${owner} ${group} ${sizeText} ${formatLsDate(node.mtime)} ${suffix}`;
}

export function template(text: string, vars: Record<string, string>): string {
  return text.replace(/\{\{(\w+)\}\}/g, (_, key: string) => vars[key] ?? "");
}
