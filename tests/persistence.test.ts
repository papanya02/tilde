import { describe, expect, it } from "vitest";
import { makeProgress, connect } from "./helpers";
import { ProgressManager } from "../src/persistence/ProgressManager";
import { SAVE_KEY } from "../src/persistence/ProgressManager";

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
