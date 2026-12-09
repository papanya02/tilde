import type { Campaign, Mission, MissionPack } from "./contracts";

export const BROKEN_SYSTEMS_PACK: MissionPack = {
  id: "broken-systems", title: "BROKEN SYSTEMS", summary: "Linux & Infrastructure Investigation",
  description: "Three deterministic Linux investigations: audit a forgotten account, recover a service and reconstruct an intrusion.",
  domain: "linux", difficulty: "beginner", estimatedMinutes: 70,
  learningOutcomes: ["Audit accounts, permissions and scheduled tasks", "Diagnose configuration-driven service failure", "Collect authentication evidence and communicate an incident"],
  missionIds: ["broken-systems-01", "broken-systems-02", "broken-systems-03"], version: "1.0.0", contentVersion: "2",
};

export const BROKEN_SYSTEMS_MISSIONS: Mission[] = [
  {
    id: "broken-systems-01", packId: "broken-systems", title: "The Forgotten Account",
    briefing: "Audit an old Linux server after an administrator's departure. An unfamiliar account remains; investigate its purpose, files and operational risk without changing the system.",
    difficulty: "beginner", estimatedMinutes: 20, tags: ["users", "permissions", "cron"], prerequisites: [], environment: "browser-simulation", scenarioId: "forgotten-account",
    objectives: [
      { id: "environment", type: "command-observed", description: "Identify the current user and group context", config: { commands: ["whoami", "id"] } },
      { id: "account", type: "command-observed", description: "Discover the backup-old account record", config: { commands: ["getent passwd backup-old"] } },
      { id: "home", type: "command-observed", description: "Inspect the backup-old home directory", config: { commands: ["ls -la /home/backup-old"] } },
      { id: "configuration", type: "file-state", description: "Read the backup agent configuration", config: { path: "/home/backup-old/.config/backup-agent.conf" } },
      { id: "scheduled-task", type: "file-state", description: "Inspect the legacy scheduled task", config: { path: "/etc/cron.d/legacy-backup" } },
      { id: "evidence", type: "evidence-collected", description: "Collect account, configuration and scheduled-task evidence", config: { ids: ["account.record", "backup.configuration", "legacy.cron.reference"] } },
      { id: "audit-report", type: "report-submitted", description: "Submit audit findings and a safe administrative recommendation", config: { minimumLength: 80, fields: ["account", "findings", "recommendedAction"] } },
    ],
    hints: ["Start with whoami, id and getent passwd backup-old.", "Use ls -la and stat to inspect directory boundaries.", "A retired scheduled task can keep an obsolete account operationally relevant."], completionPolicy: "all-required",
    debrief: { whatHappened: "A retired monthly backup workflow left backup-old and its cron entry behind after migration.", whyItMatters: "Abandoned identities and automation can preserve unreviewed access and unexpected data movement.", detection: "Reconcile account inventories with ownership records and audit scheduled tasks.", remediation: "Use change control to disable the job, archive required data, lock the account and remove it after validation." },
  },
  {
    id: "broken-systems-02", packId: "broken-systems", title: "The Silent Service",
    briefing: "Archive synchronization stopped overnight. Investigate live service state, logs and configuration, then make the minimal correction and verify the daemon recovers.",
    difficulty: "intermediate", estimatedMinutes: 25, tags: ["systemd", "logs", "configuration"], prerequisites: ["broken-systems-01"], environment: "browser-simulation", scenarioId: "silent-service",
    objectives: [
      { id: "status", type: "service-state", description: "Inspect the failed archive-sync service", config: { service: "archive-sync.service" } },
      { id: "logs", type: "command-observed", description: "Read both the service journal and service log", config: { commands: ["journalctl -u archive-sync", "cat /var/log/archive-sync.log"] } },
      { id: "invalid-config", type: "file-state", description: "Locate the invalid retry_limit setting", config: { path: "/etc/archive-sync/agent.conf", contains: "retry_limit=zero" } },
      { id: "repair", type: "file-state", description: "Correct retry_limit to 3 while preserving the configuration", config: { path: "/etc/archive-sync/agent.conf", contains: "retry_limit=3" } },
      { id: "recovery", type: "service-state", description: "Reset and start archive-sync until it is active", config: { service: "archive-sync.service", status: "active" } },
      { id: "evidence", type: "evidence-collected", description: "Collect failure, error, repair and recovery evidence", config: { ids: ["service.initial_failure", "configuration.invalid_value", "configuration.corrected", "service.active"] } },
      { id: "recovery-report", type: "report-submitted", description: "Submit the root cause, change and verification", config: { minimumLength: 80, fields: ["rootCause", "configurationChange", "verification"] } },
    ],
    hints: ["systemctl status archive-sync establishes the initial state.", "Read the journal and the configuration before making a change.", "Use sed -i to change only retry_limit, then reset-failed and start the unit."], completionPolicy: "all-required",
    debrief: { whatHappened: "A non-numeric retry_limit stopped the archive synchronization daemon at startup.", whyItMatters: "Small configuration drift can stop critical automation without a network or hardware fault.", detection: "Monitor failed units and parse startup errors as deploy-time signals.", remediation: "Validate configuration values before release and retain an observable recovery procedure." },
  },
  {
    id: "broken-systems-03", packId: "broken-systems", title: "Midnight Intrusion",
    briefing: "A monitoring alert points to suspicious overnight authentication activity. Work from a static forensic snapshot, collect the relevant events, build the sequence and report the incident.",
    difficulty: "intermediate", estimatedMinutes: 30, tags: ["forensics", "authentication", "incident-response"], prerequisites: ["broken-systems-02"], environment: "browser-simulation", scenarioId: "midnight-intrusion",
    objectives: [
      { id: "begin", type: "command-observed", description: "Inspect host identity and the log directory", config: { commands: ["hostname", "ls -lah /var/log"] } },
      { id: "failed-logins", type: "command-observed", description: "Search auth.log for failed password attempts", config: { commands: ["grep Failed password /var/log/auth.log"] } },
      { id: "successful-login", type: "evidence-collected", description: "Collect the suspicious successful authentication", config: { ids: ["auth.successful_login", "auth.suspicious_source"] } },
      { id: "privilege-escalation", type: "evidence-collected", description: "Collect privilege escalation and command execution evidence", config: { ids: ["auth.privilege_escalation", "auth.command_execution"] } },
      { id: "timeline", type: "timeline-entry", description: "Create four chronological investigation entries", config: { count: 4 } },
      { id: "answers", type: "answer", description: "Verify the affected account and suspicious source", config: {} },
      { id: "incident-report", type: "report-submitted", description: "Submit a structured incident report", config: { minimumLength: 160, fields: ["summary", "account", "source", "timeline", "evidence", "attackSequence", "containment", "remediation"] } },
    ],
    hints: ["Use grep on auth.log for Failed password, Accepted password and sudo.", "Record the four key timestamps in chronological order.", "The report should distinguish observations, containment and long-term remediation."], completionPolicy: "all-required",
    debrief: { whatHappened: "Repeated password attempts against deploy were followed by a successful login, sudo escalation and a remote bootstrap command.", whyItMatters: "Correlated authentication and privilege events reveal attack sequence rather than isolated alerts.", detection: "Centralize SSH and sudo telemetry, alert on distributed failures and new source addresses.", remediation: "Contain the account, rotate credentials, review authorized access and require stronger authentication controls." },
  },
];

export const CASE_FILES_PACK: MissionPack = {
  id: "case-files", title: "CASE FILES", summary: "Command-line forensic investigations",
  description: "Investigate the original Clmystery evidence archive. Search records, correlate clues and verify your conclusion from the terminal.",
  domain: "linux", difficulty: "beginner", estimatedMinutes: 20,
  learningOutcomes: ["Navigate a large evidence archive from the shell", "Search and correlate unstructured text with grep and pipelines", "Verify an investigation result against encoded evidence"],
  missionIds: ["case-files-01"], version: "1.0.0", contentVersion: "1",
};
export const CASE_FILES_MISSIONS: Mission[] = [{
  id: "case-files-01", packId: "case-files", title: "The Command Line Murders",
  briefing: "A murder has taken place in Terminal City. The TCPD has handed you a large archive of reports, interviews, people, streets, vehicles and membership records. You are the investigator. Work entirely from the command line, follow the clues, identify the perpetrator and verify your conclusion against the encoded answer file. You have 20 minutes. No sudo access.",
  difficulty: "beginner", estimatedMinutes: 20, tags: ["forensics", "grep", "pipelines", "investigation"], prerequisites: [], environment: "browser-simulation", scenarioId: "clmystery",
  objectives: [
    { id: "identity", type: "command-observed", description: "Confirm the investigator account", config: { commands: ["whoami"] } },
    { id: "instructions", type: "command-observed", description: "Read the case instructions", config: { commands: ["cat instructions"] } },
    { id: "evidence-search", type: "command-observed", description: "Search the evidence archive for marked clues", config: { commands: ["grep -R CLUE mystery"] } },
    { id: "answer-check", type: "command-observed", description: "Verify your suspect against the encoded answer list", config: { commands: ["grep -qif /dev/stdin encoded"] } },
    { id: "case-report", type: "report-submitted", description: "Submit the suspect and explain which evidence led to your conclusion", config: { minimumLength: 30, fields: ["suspect", "reasoning"] } },
  ],
  hints: ["Start with pwd, ls -la and cat instructions. The actual evidence is inside mystery/.", "The word CLUE in uppercase marks relevant evidence. grep -R can search the archive recursively.", "Use grep, sort, uniq, cut, sed, head, tail and pipelines to narrow large records. Hints are available as hint1 through hint8 in the case root.", "Verify a suspect with: echo \"Suspect Name\" | md5sum | grep -qif /dev/stdin encoded. A successful match returns exit code 0."],
  completionPolicy: "all-required",
  debrief: { whatHappened: "The case archive contains the full investigation trail. The correct suspect can be verified locally against the original encoded answer list.", whyItMatters: "Large forensic collections are rarely solved by opening files one by one. Efficient shell searches and reproducible verification are essential investigative skills.", detection: "Preserve the original evidence, search for marked clues, correlate independent records and document the chain of reasoning.", remediation: "Submit a concise case report that names the suspect and cites the evidence trail used to reach the conclusion." },
}];

export const MISSION_PACKS: MissionPack[] = [BROKEN_SYSTEMS_PACK, CASE_FILES_PACK];
export const MISSIONS: Mission[] = [...BROKEN_SYSTEMS_MISSIONS, ...CASE_FILES_MISSIONS];
export const CAMPAIGNS: Campaign[] = [{ id: "academy-foundation", title: "TILDE Academy", summary: "Structured browser-first security investigations.", packIds: [BROKEN_SYSTEMS_PACK.id, CASE_FILES_PACK.id] }];
export function getPack(id: string): MissionPack | undefined { return MISSION_PACKS.find((pack) => pack.id === id); }
export function getMission(id: string): Mission | undefined { return MISSIONS.find((mission) => mission.id === id); }
