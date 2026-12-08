# TILDE Academy — Platform Architecture

## 1. Architecture decision

TILDE remains a static React + TypeScript + Vite application for the first releases. The current terminal, virtual filesystem, virtual system, SSH simulation, mission validation and local persistence remain the foundation.

The Academy layer is added above the existing game engine. It must not replace the current engine in one large refactor.

### Runtime modes

- **Browser simulation (default):** deterministic virtual Linux, network, HTTP/API and incident data. No backend and no real network access.
- **Local runtime (future, opt-in):** Docker or Podman on the learner's own machine, controlled through a separately installed local bridge. This is not required for the static site.
- **External reference:** links to upstream lab documentation or source repositories. A link is not presented as an integrated or isolated lab.

## 2. Target repository structure

This is the target structure to grow into incrementally. Existing files should be moved only when a phase requires it; do not perform a mass rename as part of the foundation work.

~~~text
src/
  app/
    App.tsx
    routes/
    providers/
  components/
    Sidebar/
    ChallengePanel/
    Terminal/
    StatusBar/
    HelpModal/
    AcademyShell/             # academy navigation and shared layout
    MissionCatalog/           # pack and mission discovery
    MissionWorkspace/         # mission brief + terminal + evidence
    ObjectiveList/            # objective states and verification
    EvidencePanel/            # collected clues and timeline
    HttpWorkbench/            # virtual HTTP/API request inspector
    LabRuntimePanel/          # optional local runtime controls
  academy/
    catalog/
      packs.ts                # registered mission packs
      missions.ts             # mission lookup/indexes
    contracts/
      campaign.ts
      mission-pack.ts
      mission.ts
      objective.ts
      evidence.ts
      runtime.ts
    progress/
      AcademyProgress.ts
      migrations/
    authoring/
      schema.ts
      validate-pack.ts
  engine/
    challenges/               # legacy level compatibility stays here initially
    commands/
    filesystem/
    shell/
    ssh/
    terminal/
    users/
    system/                   # virtual processes/services/cron/network
    objectives/
      ObjectiveEngine.ts
      validators/
        command.validator.ts
        file-state.validator.ts
        service-state.validator.ts
        network-state.validator.ts
        answer.validator.ts
        evidence.validator.ts
        report.validator.ts
    scenarios/
      ScenarioLoader.ts
      ScenarioRuntime.ts
    runtimes/
      BrowserSimulationRuntime.ts
      LocalContainerRuntime.ts # future adapter; not enabled by default
  content/
    packs/
      the-night-shift/
      broken-systems/
      digital-investigation/
      network-investigations/
      web-security/
      incident-response/
  persistence/
    Storage.ts
    ProgressManager.ts
    migrations/
  validation/                 # existing mission validation compatibility
  styles/
  types/
tests/
  engine/
  academy/
  content/
  integration/
docs/
  ARCHITECTURE.md
  COMMANDS.md
  ACADEMY_ROADMAP.md
  PLATFORM_ARCHITECTURE.md
  SAFETY_MODEL.md
~~~

## 3. Core content contracts

The exact TypeScript types should be introduced in Phase 1. The following is the intended conceptual model.

### Mission pack

A pack is a self-contained learning track with metadata and an ordered or dependency-based set of missions.

Fields:
- id: stable kebab-case ID.
- title, summary, description.
- domain: linux, web, network, forensics, recovery, exploitation, incident-response.
- difficulty: beginner, intermediate, advanced, expert.
- estimatedMinutes.
- learningOutcomes.
- missionIds.
- version and contentVersion.

### Mission

A mission contains presentation, runtime requirements, objectives, hints and completion policy.

Fields:
- id, packId, title, briefing.
- difficulty, estimatedMinutes, tags.
- prerequisites.
- environment: browser-simulation or local-container.
- scenarioId.
- objectives.
- hints.
- completionPolicy.
- debrief: what happened, why it worked, detection and remediation.

### Objective

Objective types should be explicit and validator-backed:
- command-observed
- answer
- file-state
- permission-state
- service-state
- network-state
- http-observation
- evidence-collected
- timeline-entry
- report-submitted

A content file must never contain executable JavaScript supplied by an untrusted pack. Validators are registered application code selected by a known type and validated configuration.

### Evidence

Evidence is a structured record produced by engine events:
- id, missionId, kind, source.
- observedAt (simulation timestamp).
- summary.
- details (typed, serializable, no secrets intended for UI).
- verified.

Do not store recovered passwords in visible mission metadata or hint text. Credential discovery continues to be verified through actual command output, as in THE NIGHT SHIFT.

## 4. Engine boundaries

### Academy catalog
Loads and validates pack metadata, resolves prerequisites and provides the catalog to the UI. It does not execute commands.

### Mission engine
Owns mission lifecycle, objective state, hints, evidence and completion. It emits idempotent events such as objective.completed and mission.completed.

### Environment runtime
Provides a common interface to the active environment:
- start()
- stop()
- reset()
- getStatus()
- executeCommand() (only for command-capable environments)
- subscribeEvents()

The current SSH/virtual shell stack is wrapped by BrowserSimulationRuntime; it is not rewritten.

### Validators
Each validator receives a typed objective configuration plus a read-only runtime snapshot or a specific evidence event. It returns pass/fail plus a learner-facing explanation. It must not mutate runtime state.

### Persistence
Academy progress is versioned independently from the existing tilde.save.v1 document at first. A migration/adapter maps existing completed accounts and evidence into the new view. Only after compatibility tests pass should the storage format be unified.

## 5. UI information architecture

Primary navigation:
1. **Home** — continue current mission, overall progress, recent activity.
2. **Academy** — learning domains and mission packs.
3. **Mission workspace** — briefing, objectives, hints, terminal or workbench, evidence.
4. **Progress** — completed missions, skills practiced, achievements.
5. **Help / About** — command reference, simulation disclosure, reset controls.

Mission workspace:
- Left: mission briefing, learning outcomes, objective checklist, hints.
- Right: terminal or tool workbench.
- Secondary panel: evidence collected, events and mission completion feedback.
- Mobile: switchable Brief / Terminal / Evidence tabs; terminal remains fully keyboard usable.

Keep the existing terminal-first layout and its current interaction model. Academy navigation is additive.

## 6. Save compatibility

- Do not rename or remove tilde.save.v1 during Phase 1.
- Add a separate versioned Academy progress document for new packs.
- Store stable IDs, not array positions or display titles.
- Migrations must be deterministic and tested against fixtures from previous releases.
- Reset-account, reset-campaign and reset-all must have clearly defined scope across both legacy and Academy progress.
- A failed storage write must not crash the game.

## 7. Testing strategy

- Contract tests: valid and invalid mission packs.
- Validator tests: each objective type and negative cases.
- Runtime tests: reset, stop, failure and event ordering.
- Compatibility tests: all sixteen current levels and old save fixtures.
- End-to-end tests: connect, solve, complete, unlock, reload, resume.
- UI tests: objective updates, hints, mission completion and mobile panel navigation.

## 8. Non-goals for the first releases

- No mandatory backend, VPS, account system or hosted database.
- No silent Docker/Podman execution.
- No direct internet scanning from the browser.
- No arbitrary shell execution in the browser.
- No arbitrary JavaScript in mission content.
- No rewriting the existing sixteen-level campaign just to fit a new abstraction.


## 9. Upstream sources, reference projects and integrations

This section is the source index for implementation and curriculum research. Links are grouped by their intended role. A project appearing here is a **reference or candidate integration**, not a claim that TILDE already embeds, runs, or is affiliated with it.

Before shipping an integration, review the upstream repository's current license, maintenance status, supported deployment method, security notes and resource requirements. Pin versions or image digests for reproducible local labs. Do not copy upstream challenge content wholesale; create original TILDE missions and link to upstream projects for the full experience.

### 9.1 TILDE's application stack

| Project | Source / documentation | Intended use |
| --- | --- | --- |
| React | https://github.com/facebook/react · https://react.dev/ | UI components and application state |
| TypeScript | https://github.com/microsoft/TypeScript · https://www.typescriptlang.org/docs/ | Contracts, validators and typed mission content |
| Vite | https://github.com/vitejs/vite · https://vite.dev/guide/ | Development and static production build |
| Vitest | https://github.com/vitest-dev/vitest · https://vitest.dev/guide/ | Unit and integration tests |
| xterm.js | https://github.com/xtermjs/xterm.js · https://xtermjs.org/ | Existing browser terminal UI |
| JetBrains Mono | https://github.com/JetBrains/JetBrainsMono | Terminal typography |

### 9.2 Vulnerable web applications and API labs

These are the primary candidates for the Web Security track and the future Local Lab Runtime.

| Lab | Source repository | Best fit |
| --- | --- | --- |
| OWASP Juice Shop | https://github.com/juice-shop/juice-shop · https://owasp.org/www-project-juice-shop/ | Broad modern web vulnerabilities, gamified challenges |
| OWASP WebGoat | https://github.com/WebGoat/WebGoat · https://owasp.org/www-project-webgoat/ | Guided lessons and explanations |
| OWASP crAPI | https://github.com/OWASP/crAPI | API security, broken object-level authorization and business logic |
| DVWA | https://github.com/digininja/DVWA | Classic web vulnerability exercises |
| OWASP WrongSecrets | https://github.com/OWASP/wrongsecrets | Secret-management mistakes and secret discovery |
| OWASP Security Shepherd | https://github.com/OWASP/SecurityShepherd | Web and mobile security training |
| OWASP NodeGoat | https://github.com/OWASP/NodeGoat | Node.js / MongoDB application security |
| OWASP Mutillidae II | https://github.com/webpwnized/mutillidae | Broad deliberately vulnerable web application |
| Damn Vulnerable GraphQL Application | https://github.com/dolevf/Damn-Vulnerable-GraphQL-Application | GraphQL-specific security |
| Vulhub | https://github.com/vulhub/vulhub | Reproducible vulnerable services and environments using Docker Compose |
| OWASP Vulnerable Web Applications Directory | https://vwad.owasp.org/ | Discover and evaluate additional vulnerable applications |

**Integration priority:** Juice Shop → WebGoat → crAPI → WrongSecrets → DVWA → Vulhub. Start with one target and implement the full launch, health-check, stop, reset and cleanup lifecycle before adding more.

### 9.3 Wargames, CTFs and learning platforms

| Project / resource | Source | Intended use |
| --- | --- | --- |
| OverTheWire Bandit | https://overthewire.org/wargames/bandit/ | Linux command-line progression and credential discovery inspiration |
| picoCTF | https://github.com/picoCTF/picoCTF · https://picoctf.org/ | CTF challenge formats and beginner-to-advanced categories |
| CTFd | https://github.com/CTFd/CTFd · https://docs.ctfd.io/ | Optional future self-hosted CTF event platform; not required for TILDE |
| Root-Me | https://www.root-me.org/ | Reference for challenge categories and progression |
| pwn.college | https://pwn.college/ | Linux, program security and systems learning paths |
| OWASP Juice Shop companion guide | https://pwning.owasp-juice.shop/ | Challenge explanations and learning objectives |

Use these projects to study learning progression, challenge design and feedback. Do not mirror proprietary or community-authored challenge text; author original TILDE missions.

### 9.4 Web security standards and curriculum references

| Reference | Source | Intended use |
| --- | --- | --- |
| OWASP Web Security Testing Guide (WSTG) | https://github.com/OWASP/wstg · https://owasp.org/www-project-web-security-testing-guide/ | Web testing methodology and test-case taxonomy |
| OWASP Application Security Verification Standard (ASVS) | https://github.com/OWASP/ASVS · https://owasp.org/www-project-application-security-verification-standard/ | Defensive acceptance criteria and remediation checks |
| OWASP Top 10 | https://owasp.org/www-project-top-ten/ | High-level web risk categories |
| OWASP API Security Top 10 | https://owasp.org/www-project-api-security/ | API-specific risk categories |
| OWASP Cheat Sheet Series | https://github.com/OWASP/CheatSheetSeries · https://cheatsheetseries.owasp.org/ | Practical remediation guidance |
| PortSwigger Web Security Academy | https://portswigger.net/web-security | Excellent external web-security learning reference; not an open-source code dependency |
| CWE | https://cwe.mitre.org/ | Consistent weakness identifiers and terminology |

Map each web mission to one or more WSTG/ASVS/Top 10 references where appropriate. A category label alone is not proof of coverage; document the exact learning objective and remediation check.

### 9.5 Network, traffic analysis and infrastructure

| Project | Source | Intended use |
| --- | --- | --- |
| Nmap | https://github.com/nmap/nmap · https://nmap.org/book/man.html | Reference for service discovery concepts; TILDE browser commands remain simulated |
| Wireshark | https://github.com/wireshark/wireshark · https://www.wireshark.org/docs/ | Packet-analysis learning and supplied capture files |
| Zeek | https://github.com/zeek/zeek · https://docs.zeek.org/ | Network security monitoring and protocol metadata |
| Suricata | https://github.com/OISF/suricata · https://docs.suricata.io/ | IDS/IPS concepts and alert interpretation |
| MITRE ATT&CK | https://github.com/mitre-attack/attack-stix-data · https://attack.mitre.org/ | Adversary-behaviour taxonomy for investigation missions |
| CyberChef | https://github.com/gchq/CyberChef | Encoding, decoding and data-transformation exercises |

TILDE's built-in network simulator must only operate on scenario-defined virtual hosts and fixtures. Real scanning tools are external/local tools and must never be invoked implicitly by a browser mission.

### 9.6 Digital forensics and incident response

| Project / reference | Source | Intended use |
| --- | --- | --- |
| Autopsy | https://github.com/sleuthkit/autopsy | Disk and file-system forensics reference |
| The Sleuth Kit | https://github.com/sleuthkit/sleuthkit | File-system forensic tooling |
| Volatility 3 | https://github.com/volatilityfoundation/volatility3 | Memory-forensics learning |
| Plaso / log2timeline | https://github.com/log2timeline/plaso | Timeline construction from forensic artifacts |
| Timesketch | https://github.com/google/timesketch | Collaborative forensic timeline analysis |
| DFIR training | https://github.com/dfir.training | Curated DFIR learning resources |
| NIST SP 800-61 | https://csrc.nist.gov/pubs/sp/800/61/r2/final | Incident handling lifecycle reference |

For the first browser-based forensics missions, use small synthetic log bundles, file metadata and pre-generated evidence. Full memory images and large disk images belong in optional local labs, not in the browser app bundle.

### 9.7 Reverse engineering and binary security

| Project | Source | Intended use |
| --- | --- | --- |
| Ghidra | https://github.com/NationalSecurityAgency/ghidra | Reverse-engineering reference and optional local tool |
| radare2 | https://github.com/radareorg/radare2 | Binary inspection and reverse engineering |
| pwndbg | https://github.com/pwndbg/pwndbg | GDB enhancement for binary exploitation learning |
| pwntools | https://github.com/Gallopsled/pwntools | CTF and binary-exploitation scripting in isolated labs |
| angr | https://github.com/angr/angr | Program analysis and symbolic execution |
| ROP Emporium | https://ropemporium.com/ | Structured return-oriented programming exercises |

Binary execution, debugging and exploit development must run in a disposable local VM/container environment with no access to host secrets. The browser simulation may teach concepts using toy examples but must not pretend to execute native binaries.

### 9.8 Local lab runtimes and isolation

| Project / documentation | Source | Intended use |
| --- | --- | --- |
| Docker Engine | https://github.com/moby/moby · https://docs.docker.com/engine/ | Optional local container runtime |
| Docker Compose | https://github.com/docker/compose · https://docs.docker.com/compose/ | Multi-service lab definitions |
| Podman | https://github.com/containers/podman · https://docs.podman.io/ | Daemonless/rootless alternative |
| OCI Runtime Specification | https://github.com/opencontainers/runtime-spec | Runtime compatibility reference |
| containerd | https://github.com/containerd/containerd | Container runtime ecosystem reference |
| gVisor | https://github.com/google/gvisor · https://gvisor.dev/docs/ | Additional container isolation option to evaluate |
| Kata Containers | https://github.com/kata-containers/kata-containers · https://katacontainers.io/ | VM-backed container isolation option to evaluate |

A container is not a complete security boundary. Do not mount the host home directory or container-engine socket into a challenge. Use least privilege, resource limits, pinned images, disposable storage and loopback-only port publishing by default.

### 9.9 Standards, threat modelling and secure development

| Reference | Source | Intended use |
| --- | --- | --- |
| MITRE ATT&CK | https://attack.mitre.org/ | Threat-behaviour mapping |
| MITRE CWE | https://cwe.mitre.org/ | Weakness classification |
| NIST Cybersecurity Framework | https://www.nist.gov/cyberframework | Organising defensive learning outcomes |
| NIST Secure Software Development Framework (SSDF) | https://csrc.nist.gov/Projects/ssdf | Secure development and remediation practices |
| OWASP Threat Dragon | https://github.com/OWASP/threat-dragon | Threat-modelling exercises |
| OWASP pytm | https://github.com/OWASP/pytm | Code-based threat modelling reference |

### 9.10 How sources should be represented inside TILDE

Every upstream integration or external learning reference should have a catalog record with at least:

- id, name, summary and domain;
- sourceUrl (upstream repository or canonical project page);
- documentationUrl;
- license (verified from upstream; do not infer);
- integrationType: reference, browser-simulation or local-container;
- status: planned, experimental, supported or deprecated;
- runtimeRequirements and resourceEstimate, when applicable;
- launchInstructions, healthCheck, stopInstructions and resetInstructions for local integrations;
- lastReviewedAt and the upstream version/image digest tested.

The catalog must visibly distinguish:
1. **Built into TILDE** — original scenario running in the browser simulation.
2. **Run locally** — a real upstream application started by the learner through the optional local runtime.
3. **External resource** — a link to another project's website or repository.

Never display a reference link as though it were a working embedded lab. Keep upstream attribution and license notices with any redistributed code or assets.
