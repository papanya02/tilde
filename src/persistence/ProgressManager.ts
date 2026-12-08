import type { SerializedFs } from "../types/filesystem";
import type { VirtualSystem } from "../types/system";
import type { Challenge, ValidationRule } from "../types/challenge";
import type { LevelDefinition } from "../engine/challenges/types";
import type { StorageAdapter } from "./Storage";
import { VirtualFileSystem } from "../engine/filesystem/VirtualFileSystem";
import { UserManager } from "../engine/users/UserManager";
import { LEVEL_BY_ACCOUNT, getLevel } from "../challenges/campaign";
import { FINAL_FLAG, passwordFor } from "../challenges/credentials";
import type { EngineEvent } from "../engine/shell/ExecutionContext";
import { evaluateRules } from "../validation/MissionValidator";
import type { RuleResult } from "../validation/MissionValidator";

export const SAVE_KEY = "tilde.save.v1";
export const SAVE_VERSION = 1;

export interface AccountProgress {
  evidence: Record<string, boolean>;
  hintsUsed: number;
  history: string[];
  completed: boolean;
  completedAt?: number;
  verified?: boolean[];
  answerCorrect?: boolean;
  fs?: SerializedFs;
  system?: VirtualSystem;
}

export interface SaveData {
  version: number;
  createdAt: number;
  updatedAt: number;
  unlocked: string[];
  completed: string[];
  accounts: Record<string, AccountProgress>;
  campaignComplete: boolean;
  lastAccount?: string;
}

export interface AccountRuntime {
  vfs: VirtualFileSystem;
  system: VirtualSystem;
  history: string[];
}

export interface CompletionResult {
  firstCompletion: boolean;
  complete: boolean;
  nextAccount?: string;
  campaignComplete: boolean;
}

export function createDefaultSave(): SaveData {
  const now = Date.now();
  return {
    version: SAVE_VERSION,
    createdAt: now,
    updatedAt: now,
    unlocked: ["tilde0"],
    completed: [],
    accounts: {},
    campaignComplete: false,
  };
}

function emptyAccount(): AccountProgress {
  return { evidence: {}, hintsUsed: 0, history: [], completed: false, verified: [], answerCorrect: false };
}

export class ProgressManager {
  state: SaveData;
  private live = new Map<string, AccountRuntime>();

  constructor(
    private storage: StorageAdapter,
    public users: UserManager,
    private levels: Record<string, LevelDefinition> = LEVEL_BY_ACCOUNT,
  ) {
    this.state = this.load();

    // Recover missions saved by earlier builds where the UI reached 100%
    // but completion was not committed to the campaign state.
    for (const [account, saved] of Object.entries(this.state.accounts)) {
      if (!saved.answerCorrect || this.isCompleted(account)) continue;
      try {
        this.ensureAccount(account);
        this.checkCompletion(account);
      } catch {
        // A malformed or removed account save must not prevent the app booting.
      }
    }
  }

  private load(): SaveData {
    try {
      const raw = this.storage.getItem(SAVE_KEY);
      if (!raw) return createDefaultSave();
      const parsed = JSON.parse(raw) as SaveData;
      if (!parsed || parsed.version !== SAVE_VERSION) return createDefaultSave();
      parsed.unlocked = Array.isArray(parsed.unlocked) && parsed.unlocked.length ? parsed.unlocked : ["tilde0"];
      parsed.completed = Array.isArray(parsed.completed) ? parsed.completed : [];
      parsed.accounts = parsed.accounts && typeof parsed.accounts === "object" ? parsed.accounts : {};
      parsed.campaignComplete = Boolean(parsed.campaignComplete);
      return parsed;
    } catch {
      return createDefaultSave();
    }
  }

  persist(): void {
    this.state.updatedAt = Date.now();
    try {
      this.storage.setItem(SAVE_KEY, JSON.stringify(this.state));
    } catch {
      /* keep running in memory */
    }
  }

  level(account: string): Challenge | undefined {
    return this.levels[account]?.challenge ?? getLevel(account)?.challenge;
  }

  accountProgress(account: string): AccountProgress {
    if (!this.state.accounts[account]) this.state.accounts[account] = emptyAccount();
    return this.state.accounts[account];
  }

  isUnlocked(account: string): boolean {
    return this.state.unlocked.includes(account);
  }

  isCompleted(account: string): boolean {
    return this.state.completed.includes(account);
  }

  verificationChecks(account: string): boolean[] {
    return [...(this.accountProgress(account).verified ?? [])];
  }

  setVerificationCheck(account: string, index: number, checked: boolean): CompletionResult {
    const progress = this.accountProgress(account);
    const checks = [...(progress.verified ?? [])];
    checks[index] = checked;
    progress.verified = checks;
    this.persist();
    return this.checkCompletion(account);
  }

  submitVerificationAnswer(account: string, answer: string): boolean {
    const level = this.level(account);
    if (!level) return false;
    const expected = level.nextAccount ? passwordFor(level.nextAccount) : FINAL_FLAG;
    if (!expected) return false;
    const correct = answer.trim().toLowerCase() === expected.toLowerCase();
    const progress = this.accountProgress(account);
    if (correct && !progress.answerCorrect) {
      progress.answerCorrect = true;
      this.persist();
      this.checkCompletion(account);
    }
    return correct;
  }

  isKnownAccount(account: string): boolean {
    return Boolean(this.levels[account]) && Boolean(this.users.getUser(account));
  }

  ensureAccount(account: string): AccountRuntime {
    const existing = this.live.get(account);
    if (existing) return existing;
    const level = this.levels[account];
    if (!level) throw new Error(`Unknown account: ${account}`);
    const progress = this.accountProgress(account);
    let vfs: VirtualFileSystem;
    let system: VirtualSystem;
    if (progress.fs && progress.system) {
      vfs = VirtualFileSystem.fromJSON(progress.fs, this.users);
      system = JSON.parse(JSON.stringify(progress.system)) as VirtualSystem;
    } else {
      const built = level.build(this.users);
      vfs = new VirtualFileSystem(built.fs, this.users);
      system = built.system;
      progress.fs = vfs.toJSON();
      progress.system = JSON.parse(JSON.stringify(system)) as VirtualSystem;
    }
    const runtime: AccountRuntime = {
      vfs,
      system,
      history: [...(progress.history ?? [])],
    };
    this.live.set(account, runtime);
    this.persist();
    return runtime;
  }

  liveRuntime(account: string): AccountRuntime | undefined {
    return this.live.get(account);
  }

  evidence(account: string): Record<string, boolean> {
    return this.accountProgress(account).evidence;
  }

  saveRuntime(account: string, runtime: AccountRuntime): void {
    const progress = this.accountProgress(account);
    progress.fs = runtime.vfs.toJSON();
    progress.system = JSON.parse(JSON.stringify(runtime.system)) as VirtualSystem;
    progress.history = runtime.history.slice(-300);
    this.state.lastAccount = account;
    this.persist();
  }

  recordEvents(account: string, events: EngineEvent[]): boolean {
    const progress = this.accountProgress(account);
    let changed = false;
    const add = (key: string) => {
      if (!progress.evidence[key]) {
        progress.evidence[key] = true;
        changed = true;
      }
    };
    for (const event of events) {
      if (event.type === "command") {
        add(`command:${event.name}`);
        add(`commandline:${event.name} ${event.args.join(" ")}`.trim());
      } else if (event.type === "file-read") {
        add(`read:${event.path}`);
      } else if (event.type === "http") {
        add(`http:${event.method} ${event.path}`);
      } else if (event.type === "service") {
        add(`service:${event.service}:${event.status}`);
      } else if (event.type === "extracted") {
        add(`extracted:${event.path}`);
      } else if (event.type === "git-show") {
        add("git-show");
        if (event.commit) add(`git-show-commit:${event.commit}`);
        if (event.path) add(`git-show-path:${event.path}`);
      }
    }
    return changed;
  }

  recordOutput(account: string, output: string): boolean {
    const level = this.level(account);
    if (!level) return false;
    const secret = level.nextAccount ? passwordFor(level.nextAccount) : FINAL_FLAG;
    if (!secret) return false;
    const progress = this.accountProgress(account);
    const keys = [`secret:${secret}`];
    let changed = false;
    if (output.includes(secret)) {
      if (!progress.evidence["secret:next"]) {
        progress.evidence["secret:next"] = true;
        changed = true;
      }
      for (const key of keys) {
        if (!progress.evidence[key]) {
          progress.evidence[key] = true;
          changed = true;
        }
      }
    }
    return changed;
  }

  evaluate(account: string, vfs?: VirtualFileSystem, system?: VirtualSystem): {
    results: RuleResult[];
    complete: boolean;
    missing: string[];
    rules: ValidationRule[];
  } {
    const level = this.level(account);
    if (!level) return { results: [], complete: false, missing: [], rules: [] };
    const runtime = this.live.get(account);
    const evaluation = evaluateRules(level.validation, {
      evidence: this.evidence(account),
      vfs: vfs ?? runtime?.vfs,
      system: system ?? runtime?.system,
    });
    return { ...evaluation, rules: level.validation };
  }

  checkCompletion(account: string): CompletionResult {
    const level = this.level(account);
    const already = this.isCompleted(account);
    const evaluation = this.evaluate(account);
    const progress = level ? this.accountProgress(account) : undefined;
    const checks = progress?.verified ?? [];
    // A task can be completed either by terminal evidence or by the
    // learner's explicit checklist confirmation. The UI displays both as
    // checked, so completion must use that same combined truth.
    const allTasksVerified = Boolean(
      level &&
      level.validation.length > 0 &&
      level.validation.every((_, index) =>
        checks[index] === true || evaluation.results[index]?.satisfied === true,
      ),
    );
    const selfVerified = allTasksVerified && Boolean(progress?.answerCorrect);
    const complete = evaluation.complete || selfVerified;
    if (!level || !complete) {
      return { firstCompletion: false, complete, campaignComplete: this.state.campaignComplete };
    }
    if (already) {
      return {
        firstCompletion: false,
        complete: true,
        nextAccount: level.nextAccount,
        campaignComplete: this.state.campaignComplete,
      };
    }
    const completionProgress = this.accountProgress(account);
    completionProgress.completed = true;
    completionProgress.completedAt = Date.now();
    if (!this.state.completed.includes(account)) this.state.completed.push(account);
    if (level.nextAccount && !this.state.unlocked.includes(level.nextAccount)) {
      this.state.unlocked.push(level.nextAccount);
    }
    if (!level.nextAccount) this.state.campaignComplete = true;
    this.persist();
    return {
      firstCompletion: true,
      complete: true,
      nextAccount: level.nextAccount,
      campaignComplete: this.state.campaignComplete,
    };
  }

  hintCount(account: string): number {
    return this.accountProgress(account).hintsUsed ?? 0;
  }

  revealHint(account: string, index: number): number {
    const progress = this.accountProgress(account);
    progress.hintsUsed = Math.max(progress.hintsUsed ?? 0, index + 1);
    this.state.lastAccount = account;
    this.persist();
    return progress.hintsUsed;
  }

  setLastAccount(account: string): void {
    this.state.lastAccount = account;
    this.persist();
  }

  currentAccount(): string {
    const last = this.state.lastAccount;
    if (last && this.isUnlocked(last)) return last;
    for (const account of Object.keys(this.levels)) {
      if (this.isUnlocked(account) && !this.isCompleted(account)) return account;
    }
    return this.state.unlocked[this.state.unlocked.length - 1] ?? "tilde0";
  }

  resetEnvironment(account: string): void {
    const progress = this.accountProgress(account);
    delete progress.fs;
    delete progress.system;
    progress.history = [];
    this.live.delete(account);
    this.persist();
  }

  resetCampaign(): void {
    this.live.clear();
    this.state = createDefaultSave();
    this.persist();
  }

  resetAll(): void {
    this.live.clear();
    this.state = createDefaultSave();
    try {
      this.storage.removeItem(SAVE_KEY);
    } catch {
      /* ignore */
    }
  }

  completedCount(): number {
    return this.state.completed.length;
  }
}
