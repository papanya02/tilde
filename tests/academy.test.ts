import { describe, expect, it } from "vitest";
import { MemoryStorage } from "../src/persistence/Storage";
import { AcademyProgress } from "../src/academy/progress";
import { MISSIONS } from "../src/academy/catalog";

describe("Academy foundation", () => {
  it("registers the three Broken Systems missions with prerequisites", () => {
    expect(MISSIONS.filter((mission) => mission.packId === "broken-systems")).toHaveLength(3);
    expect(MISSIONS.some((mission) => mission.id === "case-files-01")).toBe(true);
    expect(MISSIONS[1].prerequisites).toEqual([MISSIONS[0].id]);
    expect(MISSIONS[2].prerequisites).toEqual([MISSIONS[1].id]);
  });
  it("unlocks dependent missions idempotently and persists", () => {
    const storage = new MemoryStorage();
    const progress = new AcademyProgress(storage);
    expect(progress.isUnlocked(MISSIONS[0].id)).toBe(true);
    for (const objective of MISSIONS[0].objectives) progress.setObjective(MISSIONS[0].id, objective.id, "completed");
    expect(progress.isCompleted(MISSIONS[0].id)).toBe(true);
    expect(progress.isUnlocked(MISSIONS[1].id)).toBe(true);
    progress.setObjective(MISSIONS[0].id, MISSIONS[0].objectives[0].id, "completed");
    expect(progress.completedCount()).toBe(1);
    const restored = new AcademyProgress(storage);
    expect(restored.isUnlocked(MISSIONS[1].id)).toBe(true);
  });
  it("resets only academy state", () => {
    const storage = new MemoryStorage();
    const progress = new AcademyProgress(storage);
    progress.start(MISSIONS[0].id);
    progress.resetCampaign();
    expect(progress.completedCount()).toBe(0);
    expect(progress.isUnlocked(MISSIONS[0].id)).toBe(true);
  });
});
