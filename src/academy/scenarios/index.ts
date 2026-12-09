import { registerScenario } from "./ScenarioRegistry";
import { forgottenAccountScenario } from "./broken-systems/forgotten-account.scenario";
import { silentServiceScenario } from "./broken-systems/silent-service.scenario";
import { midnightIntrusionScenario } from "./broken-systems/midnight-intrusion.scenario";
import { clmysteryScenario } from "./case-files/clmystery.scenario";
registerScenario(forgottenAccountScenario); registerScenario(silentServiceScenario); registerScenario(midnightIntrusionScenario); registerScenario(clmysteryScenario);
export { forgottenAccountScenario, silentServiceScenario, midnightIntrusionScenario, clmysteryScenario };
