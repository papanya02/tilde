import type { ScenarioDefinition } from "../contracts/scenario";
const registry = new Map<string, ScenarioDefinition>();
export function registerScenario(scenario: ScenarioDefinition): void { registry.set(scenario.id, scenario); }
export function getScenario(id: string): ScenarioDefinition | undefined { return registry.get(id); }
export function allScenarios(): ScenarioDefinition[] { return [...registry.values()]; }
