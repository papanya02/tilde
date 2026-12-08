import type { RuntimeSnapshot } from "../contracts/runtime";
export function cloneSnapshot(snapshot: RuntimeSnapshot): RuntimeSnapshot { return JSON.parse(JSON.stringify(snapshot)) as RuntimeSnapshot; }
