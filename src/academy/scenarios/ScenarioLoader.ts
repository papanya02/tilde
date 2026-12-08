import { UserManager } from "../../engine/users/UserManager";
import { VirtualFileSystem } from "../../engine/filesystem/VirtualFileSystem";
import type { ScenarioDefinition } from "../contracts/scenario";
export function loadScenario(scenario: ScenarioDefinition) {
  const users = new UserManager();
  scenario.createUsers(users);
  return { scenario, users, vfs: new VirtualFileSystem(scenario.createFilesystem(users), users), system: scenario.createSystem(users) };
}
