import type { LevelDefinition } from "../engine/challenges/types";
import level000 from "./linux-fundamentals/level-000";
import level001 from "./linux-fundamentals/level-001";
import level002 from "./linux-fundamentals/level-002";
import level003 from "./linux-fundamentals/level-003";
import level004 from "./linux-fundamentals/level-004";
import level005 from "./linux-fundamentals/level-005";
import level006 from "./linux-fundamentals/level-006";
import level007 from "./linux-fundamentals/level-007";
import level008 from "./linux-fundamentals/level-008";
import level009 from "./linux-fundamentals/level-009";
import level010 from "./linux-fundamentals/level-010";
import level011 from "./linux-fundamentals/level-011";
import level012 from "./linux-fundamentals/level-012";
import level013 from "./linux-fundamentals/level-013";
import level014 from "./linux-fundamentals/level-014";
import level015 from "./linux-fundamentals/level-015";

export const CAMPAIGN_NAME = "THE NIGHT SHIFT";
export const CAMPAIGN_TAGLINE = "Explore beyond the prompt.";

export const LEVELS: LevelDefinition[] = [
  level000,
  level001,
  level002,
  level003,
  level004,
  level005,
  level006,
  level007,
  level008,
  level009,
  level010,
  level011,
  level012,
  level013,
  level014,
  level015,
];

export const LEVEL_BY_ACCOUNT: Record<string, LevelDefinition> = Object.fromEntries(
  LEVELS.map((level) => [level.challenge.account, level]),
);

export const LEVEL_BY_ID: Record<string, LevelDefinition> = Object.fromEntries(
  LEVELS.map((level) => [level.challenge.id, level]),
);

export function getLevel(account: string): LevelDefinition | undefined {
  return LEVEL_BY_ACCOUNT[account];
}

export function getLevelByNumber(level: number): LevelDefinition | undefined {
  return LEVELS.find((entry) => entry.challenge.level === level);
}
