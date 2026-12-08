import type { Evidence } from "../contracts";
export class EvidenceManager {
  constructor(private evidence: Evidence[]) {}
  collect(item: Evidence): boolean { if (this.evidence.some((current) => current.id === item.id)) return false; this.evidence.push(item); return true; }
  has(id: string): boolean { return this.evidence.some((item) => item.id === id); }
  all(): readonly Evidence[] { return this.evidence; }
}
