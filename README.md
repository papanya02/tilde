# tilde

**Explore beyond the prompt.**

`tilde` is a complete browser-based Linux wargame. You connect to a simulated SSH host, investigate a deterministic virtual filesystem, recover handover credentials, and move through a chain of sixteen accounts. There is no backend and no real network access: the SSH client, filesystem, services, network and shell all run locally in the browser.

The campaign is **THE NIGHT SHIFT**.

---

## Quick start

```bash
npm install
npm run dev
```

Open the printed local URL, then connect from the terminal:

```text
ssh tilde0@tilde.local -p 2222
```

Initial password: `tilde0`

The password prompt is hidden, exactly like a real SSH client. Once connected, use ordinary Linux commands to investigate the account. Recover the next account's password inside the simulation, type `exit`, then SSH to the next account yourself.

### Production build

```bash
npm run build
npm run preview
```

`npm run build` type-checks the project and writes a fully static site to `dist/`. Deploy `dist/` to any static host (Netlify, Vercel, GitHub Pages, S3, nginx). No server-side runtime is required.

### Tests

```bash
npm test          # one-shot Vitest run
npm run test:watch
```

The test suite covers SSH parsing and authentication, filesystem permissions and serialization, shell parsing and execution, command simulations (services, network, cron, archives, Git), persistence, and a full sixteen-level campaign playthrough.

---

## How the game works

- **Bandit-style progression.** Each account unlocks only after the previous mission's verification rules are satisfied. A lock is enforced at authentication time, not just visually.
- **Passwords are discovered, not listed.** Credentials never appear in the mission panel, sidebar, hints or level metadata. They are revealed through virtual files, logs, services, generated keys, archives, Git history or HTTP endpoints.
- **Evidence-based verification.** The engine records real command events and output. Reading the next credential in actual terminal output is required, and some missions additionally verify live system state (for example a repaired and active service).
- **No graphical next-level button.** When a mission is complete, the terminal prints a completion notice and unlocks the next account. Connecting is always done through `ssh`.
- **`exit` disconnects.** You return to the local client shell, where only `ssh`, `help` and `clear` are available.

### Initial connection

```text
Host: tilde.local
Port: 2222
Initial user: tilde0
Initial password: tilde0
```

### Supported shell behaviour

- Quoting: single quotes, double quotes, backslash escapes
- Variables: `$HOME`, `${HOME}`, `$?`
- Tilde expansion and `--` end-of-options for the common file commands
- Pipelines: `cmd | cmd`
- Redirection: `>`, `>>`, `2>`, `2>>`, `2>/dev/null`
- Command chaining: `&&` and `;`
- Command history, `Ctrl+C`, `Ctrl+L`, line editing and mobile helper keys

Unknown commands return `bash: name: command not found`.

### Command surface

Navigation and files: `pwd`, `cd`, `ls`, `cat`, `touch`, `mkdir`, `cp`, `mv`, `rm`, `head`, `tail`, `wc`, `find`, `grep`, `file`, `stat`, `sort`, `uniq`, `cut`, `sed`, `xxd`, `echo`, `history`, `env`, `export`, `which`, `help`, `man`, `clear`, `exit`

Users and permissions: `whoami`, `id`, `groups`, `getent`, `chmod`, `chown`

System inspection: `uname`, `hostname`, `ps`, `systemctl`, `journalctl`, `crontab`

Networking: `ip`, `ss`, `dig`, `curl`

Archives and source control: `tar`, `gzip`, `gunzip`, `git` (read-only simulation)

Run `help` in a connected shell for the in-game command reference.

---

## Campaign structure

The campaign contains sixteen accounts, `tilde0` through `tilde15`, grouped into three difficulty bands. Missions cover:

1. Orientation, filesystem basics, login messages
2. Hidden files and nested directories
3. Filenames that look like options
4. Filenames containing whitespace
5. Metadata search with `find`
6. Log filtering and structured events
7. Text processing with `sort` and `uniq`
8. Users, groups and Unix permissions
9. Service-account homes and the local account registry
10. Process inspection and `/proc`
11. Broken service configuration and recovery
12. Network interfaces, sockets, DNS and HTTP
13. Scheduled jobs and generated output
14. Nested tar/gzip archives
15. Git history and removed secrets
16. A final recovery archive constrained by incident policy

The final flag is `TILDE{you_found_the_way}`.

> Credentials are educational game data. They are not protected secrets and must never be reused on a real system.

---

## Persistence and resets

Progress is stored in `localStorage` under the versioned key `tilde.save.v1`.

Each account has its own persisted:

- filesystem snapshot
- simulated system state (processes, services, cron, network, Git)
- command history
- hint reveal count
- verification evidence

Resets are available from **help / about** and always require explicit confirmation:

- **Reset account environment** — restores the selected account's original filesystem/service snapshot while keeping campaign completion, evidence and unlocked accounts.
- **Reset campaign** — clears completion, evidence, hints, environments and unlocks; returns to `LEVEL 00`.
- **Reset all progress** — removes the save entirely and returns the application to first-run state.

If storage is unavailable, the game continues in memory for the current session.

---

## Simulation disclosure

TILDE is a simulation and an educational game.

- It runs entirely in the browser and makes no backend requests for gameplay.
- `ssh`, `tilde.local`, authentication and the Linux host are simulated.
- Commands operate on a deterministic virtual filesystem and virtual system state.
- Passwords and service credentials are game data, not security controls.
- Git is a read-only deterministic reconstruction, not a real repository.
- Archives are represented structurally; no real gzip/tar binary runs.
- Progress is local to this browser profile.

See [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) for the engine design and [docs/COMMANDS.md](docs/COMMANDS.md) for command semantics.

---

## Project layout

```text
src/
  app/                React application shell
  components/         Sidebar, mission panel, terminal, status bar, help modal
  challenges/         Credential table, campaign registry, level definitions
  engine/
    challenges/       Shared base filesystem/system builder and level contracts
    commands/         Virtual Linux commands
    filesystem/       Paths, permissions, virtual filesystem
    shell/            Tokenizer, execution context, shell runtime
    ssh/              SSH option parsing and authentication
    terminal/         Local client + remote session orchestration
    users/            Accounts and groups
  persistence/        Versioned localStorage save and progress manager
  styles/             Theme, layout and terminal styling
  types/              Shared TypeScript types
  validation/         Mission rule evaluation
tests/                Vitest suites
```

## License

Educational project. Use at your own risk; no real systems are touched.
