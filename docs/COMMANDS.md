# TILDE command reference

The remote shell implements a focused subset of GNU/Linux behaviour. Commands run against a virtual filesystem and virtual system state. Unknown commands produce a bash-style error:

```text
bash: not-a-command: command not found
```

Run `help` for a short in-game index, `help <command>` or `man <command>` for the same usage text shown here.

## Shell grammar

- Single quotes preserve everything literally.
- Double quotes allow `$VAR` / `${VAR}` expansion and backslash escapes.
- Backslash escapes the next character outside single quotes.
- `~` and `~/path` expand to the account home directory.
- Variables: `HOME`, `USER`, `LOGNAME`, `SHELL`, `PATH`, `PWD`, `OLDPWD`, `?` and anything set with `export`.
- Pipelines: `cmd | cmd | cmd`. Only the last command writes to the terminal; intermediate stdout becomes stdin.
- Redirection: `>`, `>>`, `2>`, `2>>`, `2>/dev/null`.
- Chaining: `&&` (run next only on success) and `;` (always run next).
- Comments: `#` starts a comment at a token boundary.
- History: `history`, plus the terminal's up/down arrow recall.
- `Ctrl+C` cancels the current line; `Ctrl+L` clears the screen.

Not supported: subshells, `||`, glob expansion, command substitution, job control, here-documents.

## Navigation and files

| Command | Usage | Notes |
| --- | --- | --- |
| `pwd` | `pwd` | Prints the absolute working directory. |
| `cd` | `cd [directory]` | `cd`, `cd ~` and `cd /` are supported. A bare `cd` returns home. |
| `ls` | `ls [-a] [-l] [-h] [--] [path ...]` | Accepts multiple paths. `-a` includes dotfiles; `-l` shows mode, owner, group, size, mtime; `-h` makes sizes human-readable. |
| `cat` | `cat [-n] [file ...]` | `-n` numbers output lines. |
| `touch` | `touch [--] file ...` | Creates empty files or updates mtime. |
| `mkdir` | `mkdir [-p] directory ...` | `-p` creates parents and tolerates an existing directory. |
| `cp` | `cp [-r] source ... destination` | Requires `-r` for directories. |
| `mv` | `mv source ... destination` | Moves or renames files and directories. |
| `rm` | `rm [-r] [-f] [--] file ...` | Directories require `-r`. `--` allows filenames that begin with `-`. |
| `head` | `head [-n N] [file ...]` | Defaults to 10 lines; reads stdin when no file is given. |
| `tail` | `tail [-n N] [file ...]` | Defaults to 10 lines; reads stdin when no file is given. |
| `wc` | `wc [-l] [-w] [-c] [file ...]` | Counts newlines, words and bytes. |
| `echo` | `echo [-n] [string ...]` | `-n` suppresses the trailing newline. |
| `which` | `which command ...` | Resolves commands through `/usr/bin`, `/usr/sbin`. |
| `file` | `file [--] file ...` | Reports regular file, directory, symlink, gzip or tar. |
| `stat` | `stat [--] file ...` | Shows size, mode, owner, group and mtime. |

Files can contain spaces or begin with `-`. Quote them or use `--`, for example:

```bash
cat "/srv/records/night shift/handoff key.txt"
cat -- -handoff
ls -- -payload
```

## Search and text processing

| Command | Usage | Notes |
| --- | --- | --- |
| `find` | `find [path ...] [-type f\|d] [-name glob] [-size N[c\|k\|M]] [-user name] [-group name] [-readable] [-executable]` | Searches recursively from each path (default `.`). `-size` is an exact match; `c` is bytes, bare numbers are 512-byte blocks. `-name` supports `*` and `?`. Results are printed in traversal order. |
| `grep` | `grep [-i] [-n] [-r] [-v] [-l] pattern [file ...]` | Basic regular-expression matching. `-r` searches recursively, `-v` inverts, `-l` prints filenames, `-n` prints line numbers. No file means stdin. |
| `sort` | `sort [-u] [-r] [-n] [file ...]` | Lexical by default, numeric with `-n`, reverse with `-r`, unique with `-u`. |
| `uniq` | `uniq [-u] [-d] [-c] [file]` | Operates on **adjacent** equal lines, like GNU `uniq`. Combine with `sort`. |
| `cut` | `cut -d delimiter -f fields [file ...]` | `fields` accepts comma lists and ranges such as `1,3` or `2-4`. |
| `sed` | `sed [-i] 's/pattern/replacement/[g]' [file ...]` | Stream substitution. `-i` writes the file in place. Any delimiter works (`s#a#b#`). Without a file, reads stdin. |
| `xxd` | `xxd [file]` | Hexdump with an ASCII column. |

Examples:

```bash
find /var/tmp/deep-cache -type f -size 15c -user tilde4 -group ops
grep -n 'status=accepted' /var/log/relay/auth.log
sort records.txt | uniq -u
cut -d: -f1,3 /etc/passwd
sed -i 's#handoff.old#handoff.key#' /etc/tilde/tilde-bridge.conf
```

## Users, groups and permissions

| Command | Usage | Notes |
| --- | --- | --- |
| `whoami` | `whoami` | Prints the connected account. |
| `id` | `id [user]` | Prints uid, gid and supplementary groups. |
| `groups` | `groups [user ...]` | Prints group memberships. |
| `getent` | `getent passwd\|group\|hosts [key]` | Queries the virtual account and host databases. |
| `chmod` | `chmod mode file ...` | Numeric (`644`, `755`) or symbolic (`u+x`, `go-w`). Only the owner or root may change modes. |
| `chown` | `chown owner[:group] file ...` | Restricted to root, as on a real system. |

Permission checks follow Unix owner/group/other semantics. Root bypasses checks. Directory traversal requires execute permission on every path component.

## System inspection

| Command | Usage | Notes |
| --- | --- | --- |
| `uname` | `uname [-a] [-s] [-n] [-r] [-m]` | Kernel and host information. |
| `hostname` | `hostname [-f] [-s] [-I]` | Host name and addresses. |
| `ps` | `ps aux \| ps -ef` | Snapshot of simulated processes, including PIDs, users, CPU/memory and command lines. |
| `systemctl` | `systemctl status\|restart\|start\|stop\|is-active [unit]` | Inspects and mutates simulated units. Restarts read the unit's `ExecStart`/configuration and can create files. |
| `journalctl` | `journalctl [-u unit] [--no-pager] [-n N]` | Queries the simulated journal; `-u` filters by unit and `-n` limits lines. |
| `crontab` | `crontab -l` | Lists the current user's cron entries. |

Service recovery is stateful. A unit that fails a restart stays failed until its configuration is repaired. Generated credentials appear only after a successful restart.

## Networking (simulated)

| Command | Usage | Notes |
| --- | --- | --- |
| `ip` | `ip addr \| ip route` | Interfaces, addresses and routing table. |
| `ss` | `ss -tulpen` | Listening TCP/UDP sockets with owning processes. |
| `dig` | `dig [+short] name [type]` | Queries the virtual DNS registry. `+short` prints answers only. |
| `curl` | `curl [-s] [-i] URL` | Fetches registered virtual HTTP routes. `-s` is silent, `-i` includes headers. Names resolve through the virtual DNS table. |

No real network access occurs. `curl` can return HTTP errors or connection failures exactly as modelled by the level.

## Archives

| Command | Usage | Notes |
| --- | --- | --- |
| `tar` | `tar -tf\|-xf file.tar[.gz] [-C directory]` | `-t` lists members, `-x` extracts. `-C` selects the destination. Supports `.tar`, `.tar.gz` and uncompressed nested payloads. |
| `gzip` | `gzip [-d] [-k] [-c] file` | Compresses by default; `-d` decompresses. `-k` keeps the input, `-c` writes to stdout. |
| `gunzip` | `gunzip file.gz` | Alias for `gzip -d`. |

Archives are represented structurally and deterministically; no real compression library runs in the browser. Sizes reported by `ls`/`stat` reflect the simulated container.

## Git (read-only simulation)

| Command | Usage | Notes |
| --- | --- | --- |
| `git` | `git status \| git log \| git show [commit[:path]] \| git diff` | Reads a deterministic repository for the current directory. |

There is no staging, commit, checkout or network operation. `git log --oneline` and `git show <commit>` reconstruct historical snapshots, including content that was later removed from the working tree.

## Shell builtins and local client

| Command | Usage | Notes |
| --- | --- | --- |
| `history` | `history` | Numbered command history for the session. |
| `env` | `env` | Prints exported variables. |
| `export` | `export [NAME=value ...]` | Sets variables for the current session. |
| `clear` | `clear` | Clears the terminal. |
| `help` | `help [command]` | Lists commands or shows one command's usage. |
| `man` | `man command` | Manual-style output for a command. |
| `exit` | `exit` | Closes the SSH session and returns to the local client. |

The **local client** (before login, or after `exit`) accepts only:

```text
ssh [user@]host [-p port]
help
clear
```

Use `ssh tilde0@tilde.local -p 2222` to connect. Passwords are entered at a hidden prompt and are never echoed.

## Exit codes

Commands return conventional status codes: `0` success, `1` general failure (missing file, denied permission), `2` usage error, `127` command not found. `&&` checks the code of the preceding pipeline.

## Persistence

Filesystem mutations, service state, history and command evidence survive a page reload per account. Resetting an account restores its original snapshot; resetting the campaign clears completion and unlocks. See the README for details.
