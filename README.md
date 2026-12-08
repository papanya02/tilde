<div align="center">

# ~ TILDE

**Explore beyond the prompt.**

*A hands-on cybersecurity academy built around interactive Linux environments, realistic investigations and terminal-first learning.*

Choose a discipline. Enter a simulated system. Investigate what happened, work with real command-line workflows, collect evidence and prove that you solved the mission.

TILDE combines a sixteen-level Linux wargame with scenario-driven infrastructure investigations — all inside your browser.

[![Launch Academy](https://img.shields.io/badge/LAUNCH-ACADEMY-2ea44f?style=for-the-badge)](https://papanya02.github.io/tilde/)
[![Source](https://img.shields.io/badge/GitHub-SOURCE-181717?style=for-the-badge&logo=github)](https://github.com/papanya02/tilde)
[![Donate](https://img.shields.io/badge/SUPPORT-DONATE-ea4c89?style=for-the-badge&logo=githubsponsors)](https://github.com/sponsors/papanya02)

[![React](https://img.shields.io/badge/React-18-61DAFB?style=flat-square&logo=react&logoColor=black)](https://react.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.6-3178C6?style=flat-square&logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Vite](https://img.shields.io/badge/Vite-5.4-646CFF?style=flat-square&logo=vite&logoColor=white)](https://vite.dev/)
[![xterm.js](https://img.shields.io/badge/Terminal-xterm.js-000000?style=flat-square)](https://xtermjs.org/)

[Academy](#the-academy) · [Linux Fundamentals](#linux-fundamentals--the-night-shift) · [Broken Systems](#broken-systems) · [How it works](#how-it-works) · [Run locally](#run-locally) · [Roadmap](#roadmap)

</div>

---

## What is TILDE?

TILDE is a browser-based cybersecurity academy for people who learn by doing.

Rather than following a sequence of passive tutorials, you enter a simulated Linux environment and work through practical tasks. Explore files, inspect permissions, trace processes, read logs, diagnose services, investigate suspicious activity and recover information hidden throughout the system.

The platform is built around two complementary ways to learn:

- **Wargames:** move through a chain of accounts by discovering credentials inside the environment.
- **Investigations:** examine a broken or suspicious system, collect evidence, complete objectives and submit a report.

TILDE is designed to make the reasoning visible. A mission is not complete just because an answer looks right — the application checks the relevant command evidence and simulated system state.

### Project principles

- **Learn by investigation.** Use the terminal and follow clues instead of copying isolated commands.
- **Evidence over guessing.** Mission completion is based on observed actions, collected evidence and verified state.
- **A real shell workflow.** Practice quoting, pipelines, redirection, command chaining and familiar Linux utilities.
- **Safe by default.** The default environment is deterministic simulation data, not a connection to real hosts.
- **Local-first.** No account or remote gameplay backend is required. Progress is saved in your browser.
- **Expandable curriculum.** New learning domains and mission packs share the Academy's typed mission and progress model.

## The Academy

The Academy is the starting point of TILDE. It brings the learning paths together and shows which disciplines are available now and which are being developed.

![TILDE Academy overview](docs/screenshots/academy.png)

There are seven learning domains in the catalog:

| Learning domain | Focus | Availability |
|---|---|---|
| Linux & Command Line | Shell fluency, permissions and host investigation | **Available** |
| Web Security | Application and API security fundamentals | In development |
| Network Security | Traffic, services and defensive visibility | In development |
| Digital Forensics | Artifacts, filesystems and timelines | In development |
| Incident Response | Triage, evidence and containment | In development |
| System Administration | Reliable, observable infrastructure | In development |
| Reverse Engineering | Understand programs without source | In development |

Linux & Command Line is the first playable domain. It currently contains two programs: **Linux Fundamentals** and **BROKEN SYSTEMS**.

## Linux Fundamentals — THE NIGHT SHIFT

![THE NIGHT SHIFT terminal](docs/screenshots/night-shift.png)

**THE NIGHT SHIFT** is a sixteen-level Linux wargame built around SSH-style account progression.

You begin with one account. Each level contains a clue to the next account's password. Find it using the tools available in the virtual system, disconnect and connect to the next account yourself.

Initial connection:

```bash
ssh tilde0@tilde.local -p 2222
```

Initial credentials:

```text
Username: tilde0
Password: tilde0
```

The password prompt is hidden, just like in a real SSH client.

### The sixteen levels

The campaign progresses through increasingly involved Linux tasks:

| Levels | Topics |
|---|---|
| 00–02 | Orientation, hidden files and nested directories |
| 03–04 | Unusual filenames, command options and whitespace |
| 05–06 | Filesystem metadata, `find`, logs and text processing |
| 07–08 | Users, groups, permissions and service accounts |
| 09–10 | Process inspection, `/proc` and service recovery |
| 11–12 | Interfaces, sockets, DNS, HTTP and scheduled jobs |
| 13–14 | Nested archives and Git history |
| 15 | Recovery archive and incident policy |

Credentials are discovered inside the environment. They are not listed in the mission panel, hints or level descriptions.

When the mission's verification rules are satisfied, the terminal prints a completion notice and unlocks the next account. There is no graphical next-level shortcut: connect through SSH to continue.

## BROKEN SYSTEMS

![BROKEN SYSTEMS mission catalog](docs/screenshots/broken-systems.png)

**BROKEN SYSTEMS** is a scenario-driven Linux and infrastructure investigation program.

Instead of following a password chain, you are given a situation, a system to investigate and a set of objectives. You must inspect the environment, gather evidence and make decisions based on what you find.

The current program contains three missions:

### 01 — The Forgotten Account

Audit an old Linux server after an administrator's departure.

- Identify an unfamiliar account and inspect its group context.
- Examine its home directory and backup-agent configuration.
- Find the legacy scheduled task.
- Collect account, configuration and cron evidence.
- Submit an audit report with a safe administrative recommendation.

### 02 — The Silent Service

An archive synchronization service has stopped working.

- Inspect the service state and read its journal.
- Find the invalid configuration value.
- Correct the configuration without replacing the whole file.
- Reset the failed unit and start the service.
- Verify that the service is active.
- Submit the root cause, change and recovery evidence.

### 03 — Midnight Intrusion

A monitoring alert points to suspicious authentication activity.

- Inspect the host and authentication logs.
- Correlate failed and successful login events.
- Collect evidence of privilege escalation and command execution.
- Build a chronological investigation timeline.
- Identify the affected account and suspicious source.
- Submit a structured incident report with containment and remediation steps.

Missions have prerequisites: complete the previous investigation to unlock the next one.

![TILDE investigation workspace](docs/screenshots/mission-workspace.png)

## How it works

TILDE is a static React + TypeScript application. The default learning environment runs entirely in the browser.

There is no remote Linux server behind the terminal. The application implements the relevant behavior as deterministic virtual state.

```text
                   TILDE ACADEMY
                         |
                React + TypeScript UI
                         |
             +-----------+-----------+
             |                       |
        Academy layer            Terminal UI
             |                    xterm.js
      Mission catalog                 |
      Objectives                 TerminalSession
      Evidence                        |
      Progress                    Shell engine
             |                        |
             +-----------+------------+
                         |
                Virtual Linux system
                         |
          +--------------+--------------+
          |              |              |
      Filesystem       Users          Services
          |              |              |
          +--------------+--------------+
                         |
                 Local persistence
                    localStorage
```

### Virtual Linux environment

The simulation includes:

- A virtual filesystem with directories, files and symbolic links.
- Unix-style owners, groups and file permissions.
- Simulated users and account records.
- Processes and systemd-style services.
- Scheduled tasks and cron entries.
- Network interfaces, routes, DNS, sockets and HTTP fixtures.
- Structured archive data and a deterministic read-only Git history.

Commands operate on this virtual environment. They do not execute arbitrary operating-system commands.

### Shell features

The shell supports common command-line behavior:

- Single and double quotes, plus backslash escaping.
- Environment variables such as `$HOME`, `${HOME}` and `$?`.
- Tilde expansion and `--` end-of-options handling for common file commands.
- Pipelines with `|`.
- Output and error redirection: `>`, `>>`, `2>`, `2>>`, `2>/dev/null`.
- Command chaining with `&&` and `;`.
- Command history, line editing, `Ctrl+C`, `Ctrl+L` and mobile helper keys.

### Command reference

| Area | Available commands |
|---|---|
| Navigation & files | `pwd`, `cd`, `ls`, `cat`, `touch`, `mkdir`, `cp`, `mv`, `rm`, `head`, `tail`, `wc`, `find`, `file`, `stat` |
| Text processing | `grep`, `sort`, `uniq`, `cut`, `sed`, `xxd`, `echo` |
| Users & permissions | `whoami`, `id`, `groups`, `getent`, `chmod`, `chown` |
| System inspection | `uname`, `hostname`, `ps`, `systemctl`, `journalctl`, `crontab` |
| Networking | `ip`, `ss`, `dig`, `curl` |
| Archives & source control | `tar`, `gzip`, `gunzip`, `git` (read-only simulation) |
| Shell utilities | `history`, `env`, `export`, `which`, `help`, `man`, `clear`, `exit` |

Run `help` inside a connected shell to see the in-game command reference.

## Evidence-based mission verification

TILDE uses a shared Academy mission model with typed objectives, evidence and mission lifecycle state.

Depending on the mission, verification can check:

- Whether a required command was executed.
- Whether a specific file was inspected or reached the expected state.
- Whether a simulated service is active.
- Whether required evidence was collected.
- Whether a timeline contains the required entries.
- Whether a structured report was submitted with the required fields.

A repair mission cannot be completed just by typing the expected answer: the simulated system must reach the required state.

Mission progress is saved locally and restored when you return.

## Persistence and resets

Progress is stored in browser `localStorage`.

The Linux campaign uses the versioned key:

```text
tilde.save.v1
```

Saved state includes unlocked and completed accounts, per-account filesystem and system snapshots, command history, hint usage and verification evidence. Academy missions also store their progress, objectives, collected evidence, timelines and submitted reports.

Available reset actions let you reset an account environment, restart the campaign or clear all progress. Reset actions require confirmation.

If browser storage is unavailable, the game can continue in memory for the current session.

## Safety and simulation disclosure

TILDE is an educational simulation.

- SSH, the host `tilde.local`, authentication and Linux accounts are simulated.
- Commands operate on a deterministic virtual filesystem and virtual system state.
- Network interfaces, DNS, sockets and HTTP services are simulated fixtures.
- Git history and archives are deterministic educational data, not real repositories or binary archive execution.
- Passwords are game data, not protected secrets.
- The browser terminal does not connect to real hosts or perform real-world network operations.

The purpose is to practice Linux workflows and security investigations in a safe, predictable environment.

Optional local container integrations are a future roadmap item; they are not required by the current application.

## Run locally

### Requirements

- Node.js 20+
- npm
- A modern browser

### Install

```bash
git clone https://github.com/papanya02/tilde.git
cd tilde
npm install
```

### Development server

```bash
npm run dev
```

Open the local URL printed by Vite.

### Production build

```bash
npm run build
npm run preview
```

The production build is written to `dist/` and can be deployed to any static hosting provider, including GitHub Pages.

### Tests

```bash
npm test
npm run test:watch
```

The test suite covers shell parsing and execution, SSH authentication, virtual filesystem permissions and serialization, command simulations, persistence, mission verification and campaign progression.

## Roadmap

TILDE is being developed as a modular cybersecurity academy. The current browser simulation remains the foundation.

Planned areas include:

- More Linux operations and system recovery scenarios.
- Web application and API security missions.
- Network and infrastructure investigations.
- Digital forensics and PCAP-based analysis.
- Incident response and threat hunting.
- Privilege and binary labs.
- Optional Docker / Podman environments through an explicit local runtime adapter.

Real local environments are intended to be opt-in. The browser-only Academy will remain usable without Docker, Podman or a remote backend.

See the [Academy roadmap](docs/ACADEMY_ROADMAP.md), [platform architecture](docs/PLATFORM_ARCHITECTURE.md), [engine architecture](docs/ARCHITECTURE.md), [command reference](docs/COMMANDS.md) and [safety model](docs/SAFETY_MODEL.md).

## Contributing

TILDE is an independent open-source project, and contributions are welcome.

You can help with:

- Bug reports and reproducible test cases.
- Shell and virtual-system improvements.
- New original mission scenarios.
- Objective validators and evidence handling.
- Documentation, accessibility and mobile usability.
- New learning domains and mission packs.

Please read the architecture and roadmap before making larger changes.

[Contribute on GitHub](https://github.com/papanya02/tilde) · [Open an issue](https://github.com/papanya02/tilde/issues)

## Support

If you find TILDE useful and want to support its continued development, you can contribute through GitHub Sponsors.

[**Support TILDE development →**](https://github.com/sponsors/papanya02)

## Credits

Designed and developed by **[Andrii Tyshkevych](https://github.com/papanya02)**.

Built with React, TypeScript, Vite and xterm.js.

Inspired by hands-on Linux learning environments, cybersecurity wargames and the open-source security community.

## License

See [LICENSE](LICENSE) for the license terms.

---

<div align="center">

**~ TILDE**

*Explore beyond the prompt.*

[Launch Academy](https://papanya02.github.io/tilde/) · [GitHub](https://github.com/papanya02/tilde) · [Donate](https://github.com/sponsors/papanya02)

Andrii Tyshkevych · 2026

</div>
