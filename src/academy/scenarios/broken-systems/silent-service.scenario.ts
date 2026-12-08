import type { ScenarioDefinition } from "../../contracts/scenario";
import { base, ensure, put, system } from "./common";

export const silentServiceScenario: ScenarioDefinition = {
  id: "silent-service", missionId: "broken-systems-02", name: "The Silent Service",
  description: "Diagnose and restore the failed archive synchronization daemon.",
  createUsers: () => {},
  createFilesystem(users) {
    const root = base(users); ensure(root, "/etc/archive-sync"); ensure(root, "/etc/systemd/system"); ensure(root, "/var/lib/archive-sync/queue"); ensure(root, "/srv/archive", "tilde", "tilde", 0o755); ensure(root, "/mnt/archive", "tilde", "tilde", 0o755); ensure(root, "/opt/archive-sync");
    put(root, "/etc/archive-sync/agent.conf", "[service]\nenabled=true\nretry_limit=zero\nsource=/srv/archive\ndestination=/mnt/archive\n", "tilde", "tilde", 0o664);
    put(root, "/etc/systemd/system/archive-sync.service", "[Unit]\nDescription=Archive synchronization daemon\n[Service]\nExecStart=/usr/local/lib/archive-sync --config /etc/archive-sync/agent.conf\n", "root", "root", 0o644);
    put(root, "/var/log/archive-sync.log", "2026-12-08 00:12:04 archive-sync[612]: loading /etc/archive-sync/agent.conf\n2026-12-08 00:12:04 archive-sync[612]: invalid retry_limit 'zero': expected positive integer\n2026-12-08 00:12:04 archive-sync[612]: startup aborted\n", "root", "adm", 0o644);
    put(root, "/var/lib/archive-sync/queue/state", "queue=0\nlast_success=2026-12-07T23:00:00Z\nstate=blocked\n", "tilde", "tilde", 0o644);
    put(root, "/opt/archive-sync/README.md", "# Archive sync\nA retry limit must be a positive integer.\n", "root", "root", 0o644);
    return root;
  },
  createSystem(users) {
    const state = system(users); state.services["archive-sync.service"] = { name: "archive-sync.service", description: "Archive synchronization daemon", status: "failed", enabled: true, configPath: "/etc/archive-sync/agent.conf", since: "2026-12-08 00:12:04", logs: [{ timestamp: "2026-12-08 00:12:04", message: "Invalid configuration: retry_limit=zero; expected positive integer." }] }; return state;
  },
  evidencePaths: { "service.initial_failure": "service:archive-sync.service:failed", "service.journal_error": "journal:archive-sync.service", "configuration.invalid_value": "/etc/archive-sync/agent.conf", "configuration.corrected": "/etc/archive-sync/agent.conf", "service.active": "service:archive-sync.service:active" },
};
