import { describe, expect, it } from "vitest";
import { makeProgress, connect } from "./helpers";
import { ProgressManager } from "../src/persistence/ProgressManager";
import { SAVE_KEY } from "../src/persistence/ProgressManager";
import { passwordFor } from "../src/challenges/credentials";

function completeFirst(progress: ProgressManager) {
  const session = connect(progress, "tilde0");
  session.submit("pwd");
  session.submit("whoami");
  session.submit("uname");
  session.submit("cat /var/lib/tilde/dispatch/onboarding.note");
}

describe("persistence", () => {
  it("persists completion and unlocked accounts in versioned storage", () => {
    const { progress, storage, users } = makeProgress();
    completeFirst(progress);
    expect(progress.isCompleted("tilde0")).toBe(true);
    expect(progress.isUnlocked("tilde1")).toBe(true);

    const raw = storage.getItem(SAVE_KEY);
    expect(raw).toBeTruthy();
    const data = JSON.parse(raw!);
    expect(data.version).toBe(1);
    expect(data.completed).toContain("tilde0");
    expect(data.unlocked).toContain("tilde1");

    const restored = new ProgressManager(storage, users);
    expect(restored.isCompleted("tilde0")).toBe(true);
    expect(restored.isUnlocked("tilde1")).toBe(true);
  });

  it("completes a mission immediately from its interactive checklist and answer", () => {
    const { progress, storage, users } = makeProgress();
    const level = progress.level("tilde0")!;
    expect(progress.isCompleted("tilde0")).toBe(false);

    // One objective is detected from terminal evidence; the learner
    // manually confirms the remaining objectives in the mission checklist.
    progress.recordEvents("tilde0", [{ type: "command", name: "pwd", args: ["-P"] }]);
    level.validation.forEach((_, index) => {
      if (index !== 0) progress.setVerificationCheck("tilde0", index, true);
    });
    expect(progress.evaluate("tilde0").results[0]?.satisfied).toBe(true);
    expect(progress.isCompleted("tilde0")).toBe(false);
    expect(progress.isUnlocked("tilde1")).toBe(false);

    expect(progress.submitVerificationAnswer("tilde0", "not-the-next-account")).toBe(false);
    expect(progress.isCompleted("tilde0")).toBe(false);
    expect(progress.submitVerificationAnswer("tilde0", ` ${passwordFor("tilde1")} `)).toBe(true);
    expect(progress.isCompleted("tilde0")).toBe(true);
    expect(progress.isUnlocked("tilde1")).toBe(true);

    const restored = new ProgressManager(storage, users);
    expect(restored.isCompleted("tilde0")).toBe(true);
    expect(restored.verificationChecks("tilde0")[0]).toBeNull();
    expect(restored.verificationChecks("tilde0").slice(1).every(Boolean)).toBe(true);
    expect(restored.accountProgress("tilde0").answerCorrect).toBe(true);
  });

  it("recovers a fully verified legacy save on reload", () => {
    const { progress, storage, users } = makeProgress();
    const level = progress.level("tilde0")!;
    level.validation.forEach((_, index) => {
      progress.setVerificationCheck("tilde0", index, true);
    });

    // Simulate an older build that saved the visible 7/7 state and answer,
    // but failed to commit the campaign completion/unlock.
    const raw = JSON.parse(storage.getItem(SAVE_KEY)!);
    raw.accounts.tilde0.answerCorrect = true;
    storage.setItem(SAVE_KEY, JSON.stringify(raw));

    const restored = new ProgressManager(storage, users);
    expect(restored.isCompleted("tilde0")).toBe(true);
    expect(restored.isUnlocked("tilde1")).toBe(true);
  });

  it("keeps account filesystem changes across a reload", () => {
    const { progress, storage, users } = makeProgress();
    const session = connect(progress, "tilde0");
    session.submit("echo persisted > /home/tilde0/saved.txt");
    const restored = new ProgressManager(storage, users);
    const runtime = restored.ensureAccount("tilde0");
    expect(runtime.vfs.readRaw("/home/tilde0/saved.txt")).toBe("persisted\n");
  });

  it("resets one environment without losing campaign progress", () => {
    const { progress } = makeProgress();
    completeFirst(progress);
    const session = connect(progress, "tilde0");
    session.submit("echo local > /home/tilde0/temp.txt");
    progress.resetEnvironment("tilde0");
    const runtime = progress.ensureAccount("tilde0");
    expect(runtime.vfs.readRaw("/home/tilde0/temp.txt")).toBeUndefined();
    expect(progress.isCompleted("tilde0")).toBe(true);
    expect(progress.isUnlocked("tilde1")).toBe(true);
  });

  it("resets the campaign and all progress", () => {
    const { progress, storage } = makeProgress();
    completeFirst(progress);
    progress.resetCampaign();
    expect(progress.completedCount()).toBe(0);
    expect(progress.isUnlocked("tilde1")).toBe(false);

    completeFirst(progress);
    progress.resetAll();
    expect(progress.completedCount()).toBe(0);
    expect(storage.getItem(SAVE_KEY)).toBeNull();
  });

  it("tracks hint reveals monotonically", () => {
    const { progress } = makeProgress();
    expect(progress.hintCount("tilde0")).toBe(0);
    progress.revealHint("tilde0", 2);
    expect(progress.hintCount("tilde0")).toBe(3);
    progress.revealHint("tilde0", 0);
    expect(progress.hintCount("tilde0")).toBe(3);
  });
});
