import { Shell } from "../../engine/shell/Shell";
import type { ShellRunResult } from "../../engine/shell/Shell";
import type { AcademyEvent } from "../contracts/events";
import type { RuntimeSnapshot } from "../contracts/runtime";
import { getScenario } from "../scenarios/ScenarioRegistry";
import "../scenarios";
import { loadScenario } from "../scenarios/ScenarioLoader";
import { RuntimeEventBus, type RuntimeListener } from "./RuntimeEventBus";
import { adaptTerminalEvents } from "./TerminalEventAdapter";
import type { CommandObservation } from "../contracts/runtime";

export class BrowserSimulationRuntime {
  private bus = new RuntimeEventBus();
  private loaded?: ReturnType<typeof loadScenario>;
  private shell?: Shell;
  private status: RuntimeSnapshot["status"] | "idle" = "idle";
  private clock = 1765152000000;
  private history: string[] = [];
  private commands: CommandObservation[] = [];
  private eventSequence = 0;
  constructor(private missionId: string, private scenarioId: string) {}
  start(): void {
    const scenario = getScenario(this.scenarioId); if (!scenario) throw new Error(`Unknown scenario: ${this.scenarioId}`);
    this.loaded = loadScenario(scenario); this.commands = [];
    const user = this.loaded.users.getUser(scenario.loginUser ?? "tilde"); if (!user) throw new Error(`Scenario user ${scenario.loginUser ?? "tilde"} is missing`);
    this.shell = new Shell({ vfs: this.loaded.vfs, users: this.loaded.users, user, system: this.loaded.system, home: user.home, history: this.history });
    this.status = "running"; this.emit("runtime.started", { status: "running" });
  }
  restore(snapshot: RuntimeSnapshot): void {
    const scenario = getScenario(this.scenarioId); if (!scenario) throw new Error(`Unknown scenario: ${this.scenarioId}`);
    this.loaded = loadScenario(scenario); this.loaded.vfs.root = snapshot.fs; this.loaded.system = snapshot.system; this.history = snapshot.commandHistory; this.commands = snapshot.commands ?? [];
    const user = this.loaded.users.getUser(scenario.loginUser ?? "tilde")!; this.shell = new Shell({ vfs: this.loaded.vfs, users: this.loaded.users, user, system: this.loaded.system, home: user.home, history: this.history }); this.status = snapshot.status === "completed" ? "completed" : "running";
  }
  stop(): void { if (this.status === "idle") return; this.status = "stopped"; this.emit("runtime.stopped", { status: "stopped" }); }
  reset(): void { this.history = []; this.start(); this.emit("runtime.reset", { status: "running" }); }
  dispose(): void { this.stop(); this.bus.clear(); this.shell = undefined; this.loaded = undefined; }
  getStatus(): RuntimeSnapshot["status"] | "idle" { return this.status; }
  getSnapshot(): RuntimeSnapshot { if (!this.loaded || !this.shell) throw new Error("Runtime has not started"); return { missionId: this.missionId, scenarioId: this.scenarioId, status: this.status === "idle" ? "ready" : this.status, cwd: this.shell.state.cwd, commandHistory: [...this.shell.state.history], commands: [...this.commands], fs: this.loaded.vfs.toJSON(), system: JSON.parse(JSON.stringify(this.loaded.system)) }; }
  executeCommand(command: string): ShellRunResult { if (!this.shell || !this.loaded) this.start(); const cwd = this.shell!.state.cwd; const result = this.shell!.run(command); this.history = this.shell!.state.history; for (const event of result.events) if (event.type === "command") this.commands.push({ name: event.name, args: event.args, code: result.code, cwd, raw: command.trim() }); const now = this.nextTimestamp(); for (const event of adaptTerminalEvents(result.events, this.missionId, this.scenarioId, now)) this.bus.emit(event); return result; }
  subscribeEvents(listener: RuntimeListener): () => void { return this.bus.subscribe(listener); }
  scenario() { if (!this.loaded) throw new Error("Runtime has not started"); return this.loaded.scenario; }
  private emit(type: AcademyEvent["type"], payload: AcademyEvent["payload"]): void { this.bus.emit({ id: `${this.missionId}:${type}:${this.eventSequence++}`, type, missionId: this.missionId, scenarioId: this.scenarioId, timestamp: this.nextTimestamp(), payload }); }
  private nextTimestamp(): number { return this.clock += 1000; }
}
