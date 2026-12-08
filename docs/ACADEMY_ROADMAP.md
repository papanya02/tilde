# TILDE Academy — Product Roadmap

> Status: architecture foundation. This document extends the existing THE NIGHT SHIFT game; it does not replace its engine or campaign.

## Product direction

TILDE becomes a modular cybersecurity playground with one interface, one progress system and multiple kinds of learning environments.

The core product remains a browser-first Linux wargame. The current sixteen-account THE NIGHT SHIFT campaign is the first campaign and remains playable throughout development.

### Product principles

1. **Keep the existing game working.** SSH, the virtual Linux shell, credentials, evidence-based verification, progress, save migration and the current sixteen levels are compatibility requirements.
2. **Progressive realism.** Start with deterministic browser simulations. Add real local containers only behind an explicit environment adapter in a later phase.
3. **One learner experience.** Campaigns, missions, hints, verification, achievements and progress use shared contracts.
4. **Mission packs, not hard-coded screens.** New content should be added through registered packs and typed definitions, not bespoke React components.
5. **Evidence over guesswork.** A task completes only when the engine observes the required actions or verifies the required state.
6. **Safe by default.** Simulated targets are isolated game data. Real containers bind to loopback, use disposable volumes and never expose vulnerable services publicly by default.
7. **Small, testable releases.** Each phase ends with tests, a working build and a usable product increment.

## Learning domains

| Domain | Mission styles | Initial environment |
| --- | --- | --- |
| Linux Operations | Wargame, investigation, repair | Virtual Linux |
| Web Security | Guided challenge, API investigation | Virtual HTTP/API |
| Network & Infrastructure | Recon, service discovery, diagnosis | Virtual network |
| Digital Forensics | Evidence hunt, timeline, incident report | Virtual files and PCAP metadata |
| System Recovery | Broken-system troubleshooting | Virtual Linux/systemd |
| Privilege & Binary Labs | Permission audit, safe binary puzzles | Virtual Linux; later isolated container |

## Mission types

- **Wargame:** sequential accounts and credentials, inspired by the current Bandit-like flow.
- **Investigation:** collect evidence from files, logs, command output and network traces.
- **Repair:** diagnose a broken service or configuration and restore a target state.
- **Network analysis:** inspect hosts, interfaces, routes, ports, DNS and HTTP services in a deterministic network.
- **Web/API challenge:** inspect requests and responses, identify a flaw, prove impact in a deliberately vulnerable local target, then optionally explain remediation.
- **Forensics:** reconstruct a timeline from logs, file metadata and supplied packet captures.
- **Incident response:** triage, contain, recover and write a concise incident report.
- **Container lab (later):** launch a disposable local environment through a runtime adapter.

## Release sequence

### Phase 0 — Stabilize and document the current game

**Goal:** protect the existing experience before adding new systems.

Deliverables:
- Preserve THE NIGHT SHIFT and all sixteen accounts.
- Record current command, SSH, verification and persistence contracts.
- Add regression tests for level completion, unlocks, reload/resume and resets.
- Add a content authoring guide and a release checklist.

Acceptance:
- Existing campaign playthrough test passes.
- Build and tests pass.
- Existing saves remain readable.

### Phase 1 — Academy foundation and mission-pack registry

**Goal:** separate the idea of a campaign from the current Linux campaign without rewriting the runtime.

Deliverables:
- Typed Campaign, MissionPack and Mission metadata.
- Stable IDs, domain tags, difficulty, prerequisites, estimated duration and learning outcomes.
- A registry that can list multiple packs while the current campaign remains the default.
- A compatibility adapter from existing LevelDefinition to the new mission contract.
- A catalog view with filters for domain and difficulty.
- A unified progress summary across packs, without changing current save semantics prematurely.

Acceptance:
- THE NIGHT SHIFT appears as the first registered pack.
- Existing account selection and SSH login work exactly as before.
- A second small sample pack can be registered without changing the terminal UI.

### Phase 2 — Mission engine v2: objectives, evidence and validators

**Goal:** support different mission styles through a common objective system.

Deliverables:
- Objective definitions: command, file-state, service-state, network-state, answer, evidence and report.
- Validator registry with typed validator implementations.
- Hints with progressive reveal and optional score cost.
- Mission lifecycle: locked → available → active → completed.
- Completion event emitted once; next mission unlocks only after all required objectives pass.
- Manual verification UI retained for answer-based tasks; automatic checks for state-based tasks.
- Versioned save migration for new pack progress.

Acceptance:
- Existing mission validators are represented by compatibility validators.
- Automatic and manual checks can coexist.
- Completion message and next-level unlock happen without reload.
- Duplicate completion events do not award duplicate progress.

### Phase 3 — Investigation and Broken Systems packs

**Goal:** add two new experiences that fit the current virtual Linux engine.

Initial packs:
- **Broken Systems:** failed Nginx-like service, wrong ownership, missing config, broken cron output, exhausted disk simulation.
- **Digital Investigation:** suspicious login, altered file, unusual process, shell history, log correlation and evidence timeline.

Deliverables:
- Scenario fixtures for filesystem and virtual-system state.
- Read-only evidence collection objectives.
- Repair objectives that check actual virtual-system state.
- Mission report panel showing discovered evidence and completed objectives.
- 8–12 original missions across both packs.

Acceptance:
- Learner can solve each mission using the terminal and documented commands.
- A repair mission cannot pass by merely typing the expected answer; the simulated state must actually be repaired.
- Reset restores the scenario to its original state.

### Phase 4 — Network simulator expansion

**Goal:** make the existing virtual network useful for multi-step investigations.

Deliverables:
- Scenario-local network topology: hosts, interfaces, routes, DNS, listeners and HTTP routes.
- Deterministic service banners and response fixtures.
- Read-only Nmap-style discovery command implemented as a simulator command, not a real scanner.
- Network evidence events and validators.
- 6–8 missions: unknown host, hidden service, DNS mismatch, exposed debug endpoint, suspicious outbound connection.

Acceptance:
- All network actions stay inside the virtual network.
- No arbitrary real-world IP scanning or outbound connections are introduced.
- Results are deterministic and testable.

### Phase 5 — Web and API Security packs

**Goal:** teach web security concepts with an integrated request/response workbench.

Deliverables:
- In-browser HTTP request composer and response viewer for virtual targets.
- Request history, headers, cookies and JSON body inspection.
- Virtual API target with intentionally vulnerable routes.
- Missions inspired by OWASP learning themes: access control, IDOR/BOLA, injection concepts, authentication mistakes, security misconfiguration and business logic.
- Remediation objective after the exploit demonstration.

Integration policy:
- Do not embed third-party vulnerable applications into the browser shell.
- First implement small, original, deterministic virtual targets.
- Later, provide optional links or local-container launch adapters for projects such as Juice Shop, crAPI, WebGoat and DVWA.

Acceptance:
- A learner can complete a complete request → observation → proof → remediation workflow.
- Target is local simulation or explicitly isolated local container.
- Each challenge has a defensive explanation.

### Phase 6 — Optional real environments

**Goal:** connect real local open-source labs without making them a requirement.

Deliverables:
- Runtime adapter interface: availability, launch, status, stop, reset and logs.
- Docker/Podman adapter running on the learner's own machine.
- Explicit user action before a container starts.
- Loopback-only port binding by default.
- Resource limits, health checks, disposable volumes and cleanup.
- Lab catalog metadata for supported upstream projects.

Candidate integrations:
- OWASP Juice Shop
- OWASP WebGoat
- OWASP crAPI
- DVWA
- WrongSecrets
- Vulhub scenarios

Acceptance:
- Browser-only mode still works with no Docker/Podman installed.
- Containers are never launched silently.
- Stop/reset removes disposable state.
- Documentation explains that vulnerable targets must not be exposed publicly.

### Phase 7 — Advanced tracks

**Goal:** add advanced topics only after the core objective and runtime systems are stable.

Potential packs:
- Privilege escalation in disposable virtual machines.
- Binary exploitation fundamentals and memory-layout puzzles.
- Reverse engineering of toy binaries or supplied artifacts.
- PCAP-based network forensics.
- Incident response and threat-hunting scenarios.
- Secure coding and remediation labs.

Real binary execution belongs in an isolated runtime, not the browser JavaScript shell.

## Recommended first implementation milestone

Build Phase 1 first, then deliver one complete Phase 3 pack as proof that the architecture supports more than credential-hunt levels.

Do not start by implementing every domain or a Docker manager. The mission registry, objective model and compatibility layer are the foundation.

## Definition of done for every phase

- Typed implementation and content schema.
- Unit tests for new engine behaviour.
- At least one end-to-end mission playthrough.
- Save/reload and reset coverage.
- Keyboard and narrow-screen usability.
- Updated docs and command references.
- npm test and npm run build pass.
- No regression in THE NIGHT SHIFT.
