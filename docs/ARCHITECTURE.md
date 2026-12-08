# TILDE architecture

TILDE is a static Vite + React + TypeScript application. Everything that would normally require a remote Linux host is implemented as deterministic in-browser state.

## Runtime layers

```text
React UI
  Sidebar / ChallengePanel / HelpModal / StatusBar
  TerminalView (xterm.js input, rendering, resize, hidden password)
        │
TerminalSession
  local client mode ── ssh parsing ── authentication ── remote session
        │                                                │
        │                                       Shell (pipelines, redirects,
        │                                        history, events)
        │                                                │
        │                                  command registry + command context
        │                                                │
        │                         VirtualFileSystem + VirtualSystem + UserManager
        │
ProgressManager
  evidence, completion, hints, per-account runtime, versioned save
```

### `TerminalSession`

Owns the distinction between local and connected modes. The local mode understands only `ssh`, `help`, `clear` and `exit`. SSH requests are parsed, checked against the host/port simulation and authenticated against the credential table and unlock state. On success it creates a `Shell` bound to that account's persisted filesystem and system state.

Password input is handled by `TerminalView` separately: characters are accumulated but never rendered. The session receives the password only on submit.

After every remote command the session:

1. records command/read/http/service/extracted/git events,
2. checks combined output for the current mission's next credential,
3. persists the account runtime,
4. evaluates completion and unlock rules,
5. prints a textual completion notice when a level is first completed.

### Shell

`Tokenizer.ts` implements the supported grammar: quoting, escapes, variable expansion, `~`, pipelines, `>`/`>>`/`2>`/`2>>`, `&&`, `;` and comments. `Shell.ts` executes pipelines, feeds stdout into downstream commands, applies redirects, suppresses commands after failed `&&`, and emits events consumed by verification.

Only the final command in a pipeline writes to the visible terminal. Intermediate stdout becomes stdin.

### Filesystem

`VirtualFileSystem` stores a serializable tree of directories, files and symlinks. Nodes carry owner, group, mode and mtime. Reads and writes check Unix-style owner/group/other bits; root bypasses permission checks. The filesystem supports symlink traversal, `mkdir -p`, recursive removal, copy/move, archive-aware nodes and JSON round-tripping for persistence.

`/bin` and `/sbin` are symlinks into `/usr`, and every supported command has a placeholder executable so `which` and `ls /usr/bin` behave plausibly.

### Virtual system

`VirtualSystem` contains processes, systemd-style services, cron entries, network interfaces/routes/DNS/listeners/HTTP services, and Git repositories. Command simulations read and mutate this state:

- `systemctl restart` reads `KeyFile=` from the service configuration, fails if it is missing, or creates a generated credential at the service's output path when valid.
- `curl` resolves virtual DNS names and serves routes from registered HTTP services, substituting `{{SECRET}}` for the mission credential.
- `tar`/`gzip` operate on structured archive metadata, including nested gzip→tar→gzip chains.
- `git log`/`git show` reconstruct commits, snapshots and diffs from the virtual repository.

### Challenge model

Every level is a `LevelDefinition`:

```ts
interface LevelDefinition {
  challenge: Challenge;
  build(users: UserManager): { fs: VDirNode; system: VirtualSystem };
}
```

`Challenge` contains presentation (title, description, story, objectives, hints), the next account, and validation rules. Builders create the account-specific filesystem and system state using shared helpers and the mission's credential value.

`src/challenges/credentials.ts` is the single credential source. It is imported by challenge builders and service/http simulations; the UI never imports it or renders its values.

### Verification

`MissionValidator` evaluates rules against two inputs:

- persisted evidence keys derived from real command events and actual output,
- live runtime checks (`service-active`, `file-contains`) against the account's current filesystem/system.

A mission is complete only when every rule is satisfied. Completion is idempotent and unlocks the next account exactly once. A final mission sets the campaign-complete flag.

### Persistence

`ProgressManager` owns the save document:

```ts
{
  version: 1,
  createdAt, updatedAt,
  unlocked: string[],
  completed: string[],
  accounts: Record<string, {
    evidence, hintsUsed, history, completed, completedAt, fs?, system?
  }>,
  campaignComplete,
  lastAccount?
}
```

The save lives under `tilde.save.v1` in `localStorage`. In-memory runtimes are hydrated from the save or built from the level definition on first login. Every command persists the active account's filesystem, system and history.

Storage failures are swallowed so the game remains playable in private modes where `localStorage` is unavailable.

## Extending the campaign

1. Create a new level builder under `src/challenges/<campaign>/` that returns a filesystem and system.
2. Add a credential entry to `src/challenges/credentials.ts`.
3. Add validation rules and presentation data to the `Challenge`.
4. Register the level in `src/challenges/campaign.ts`.
5. Add a playthrough entry to `tests/campaign.test.ts` and a focused test if the level introduces new mechanics.

No UI changes are needed: the sidebar and progress calculations derive from the campaign registry.
