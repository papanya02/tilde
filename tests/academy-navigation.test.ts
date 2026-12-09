import { describe, expect, it } from "vitest";
import { DOMAINS } from "../src/academy/contracts";
import { MISSION_PACKS, MISSIONS } from "../src/academy/catalog";
import { LEVELS } from "../src/challenges/campaign";

describe("Academy learning paths", () => {
  it("exposes all seven planned cybersecurity domains", () => {
    expect(DOMAINS.map((domain) => domain.id)).toEqual([
      "linux",
      "web",
      "network",
      "forensics",
      "incident-response",
      "system-administration",
      "reverse-engineering",
    ]);
  });

  it("places the existing 16-level Linux Fundamentals campaign alongside Academy packs", () => {
    expect(LEVELS).toHaveLength(16);
    expect(MISSION_PACKS.some((pack) => pack.domain === "linux")).toBe(true);
    expect(MISSIONS).toHaveLength(4);
    expect(MISSION_PACKS.some((pack) => pack.id === "case-files")).toBe(true);
  });
});
