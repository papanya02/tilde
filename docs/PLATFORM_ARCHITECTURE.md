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
