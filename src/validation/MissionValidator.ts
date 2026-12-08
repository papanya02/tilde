import type { ValidationRule } from "../types/challenge";
import type { VirtualFileSystem } from "../engine/filesystem/VirtualFileSystem";
import type { VirtualSystem } from "../types/system";

export interface ValidationContext {
  evidence: Record<string, boolean>;
  vfs?: VirtualFileSystem;
  system?: VirtualSystem;
}

export interface RuleResult {
  label: string;
  satisfied: boolean;
}

export function ruleSatisfied(rule: ValidationRule, context: ValidationContext): boolean {
  const evidence = context.evidence;
  switch (rule.kind) {
    case "file-read":
      return Boolean(evidence[`read:${rule.path}`]);
    case "command": {
      if (!evidence[`command:${rule.name}`]) return false;
      if (!rule.contains || rule.contains.length === 0) return true;
      return Object.keys(evidence).some((key) => {
        if (!key.startsWith(`commandline:${rule.name} `)) return false;
        return rule.contains!.every((part) =>
          key.toLowerCase().includes(part.toLowerCase()),
        );
      });
    }
    case "secret":
      return Boolean(evidence["secret:next"]);
    case "http":
      return Boolean(evidence[`http:${rule.method} ${rule.path}`]);
    case "service-active":
      return context.system?.services[rule.service]?.status === "active";
    case "file-contains": {
      const content = context.vfs?.readRaw(rule.path);
      return Boolean(content?.includes(rule.text));
    }
    case "git-show":
      if (!evidence["git-show"]) return false;
      if (!rule.commit) return true;
      return Object.keys(evidence).some(
        (key) => key.startsWith("git-show-commit:") && key.slice("git-show-commit:".length).startsWith(rule.commit!),
      );
    case "any":
      return rule.rules.some((sub) => ruleSatisfied(sub, context));
  }
}

export function evaluateRules(
  rules: ValidationRule[],
  context: ValidationContext,
): { results: RuleResult[]; complete: boolean; missing: string[] } {
  const results = rules.map((rule) => ({
    label: rule.label,
    satisfied: ruleSatisfied(rule, context),
  }));
  const missing = results.filter((result) => !result.satisfied).map((result) => result.label);
  return { results, complete: missing.length === 0, missing };
}
