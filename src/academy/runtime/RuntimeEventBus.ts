import type { AcademyEvent } from "../contracts/events";
export type RuntimeListener = (event: AcademyEvent) => void;
export class RuntimeEventBus {
  private listeners = new Set<RuntimeListener>();
  subscribe(listener: RuntimeListener): () => void { this.listeners.add(listener); return () => this.listeners.delete(listener); }
  emit(event: AcademyEvent): void { for (const listener of this.listeners) listener(event); }
  clear(): void { this.listeners.clear(); }
}
