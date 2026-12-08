import type { ScenarioDefinition } from "../../contracts/scenario";
import { base, addBackupUser, ensure, put, system } from "./common";

export const forgottenAccountScenario: ScenarioDefinition = {
  id: "forgotten-account", missionId: "broken-systems-01", name: "The Forgotten Account",
  description: "Audit the legacy backup account and its remaining operational artifacts.",
  createUsers: addBackupUser,
  createFilesystem(users) {
    const root = base(users);
    ensure(root, "/home/backup-old", "backup-old", "backup", 0o755);
    ensure(root, "/home/backup-old/.config", "backup-old", "backup", 0o755);
    ensure(root, "/home/backup-old/archive", "backup-old", "backup", 0o755);
    ensure(root, "/etc/cron.d"); ensure(root, "/etc/backup"); ensure(root, "/opt/legacy-backup");
    put(root, "/etc/passwd", users.passwdText()); put(root, "/etc/group", users.groupText());
    put(root, "/etc/shadow", "root:*:20000:0:99999:7:::\ntilde:*:20000:0:99999:7:::\nbackup-old:*:19401:0:99999:7:::\n", "root", "shadow", 0o640);
    put(root, "/home/backup-old/.profile", "# legacy backup profile\nexport BACKUP_PROFILE=legacy\n", "backup-old", "backup", 0o640);
    put(root, "/home/backup-old/.config/backup-agent.conf", "[agent]\nprofile=legacy-monthly\nsource=/srv/legacy-data\ndestination=/mnt/retired-backup\nowner=backup-old\n", "backup-old", "backup", 0o644);
    put(root, "/home/backup-old/archive/README.txt", "Legacy backup workflow\n======================\nbackup-old operated the monthly archive transfer before the storage migration. The workflow was retired in 2025; preserve records, then disable the account and remove the cron entry through change control.\n", "backup-old", "backup", 0o644);
    put(root, "/etc/cron.d/legacy-backup", "# Retired workflow - pending removal\n15 02 * * 0 backup-old /usr/local/sbin/legacy-backup --config /home/backup-old/.config/backup-agent.conf\n", "root", "root", 0o644);
    put(root, "/etc/backup/backup.conf", "active_profile=primary\nlegacy_profile=deprecated\n", "root", "backup", 0o640);
    put(root, "/opt/legacy-backup/README.md", "# Legacy backup\nThis component is retained for audit history only.\n", "root", "root", 0o644);
    put(root, "/var/log/auth.log", "Dec 08 00:04:14 archive sshd[821]: Accepted publickey for tilde from 198.51.100.18 port 44201 ssh2\n", "root", "adm", 0o640);
    return root;
  },
  createSystem: system,
  evidencePaths: {
    "account.record": "getent:passwd:backup-old", "account.home_directory": "/home/backup-old",
    "backup.configuration": "/home/backup-old/.config/backup-agent.conf", "legacy.cron.reference": "/etc/cron.d/legacy-backup", "backup.archive.note": "/home/backup-old/archive/README.txt",
  },
};
