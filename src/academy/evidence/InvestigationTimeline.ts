export interface TimelineEvent { id: string; at: number; label: string; detail: string; verified: boolean; }
export class InvestigationTimeline {
  constructor(private events: TimelineEvent[]) {}
  add(event: TimelineEvent): boolean { if (this.events.some((item) => item.id === event.id)) return false; this.events.push(event); this.events.sort((a, b) => a.at - b.at); return true; }
  all(): readonly TimelineEvent[] { return this.events; }
}
