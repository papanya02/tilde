import type { GroupRecord, Identity, UserRecord } from "../../types/user";

const SYSTEM_USERS: UserRecord[] = [
  { name: "root", uid: 0, gid: 0, gecos: "root", home: "/root", shell: "/bin/bash" },
  { name: "daemon", uid: 1, gid: 1, gecos: "daemon", home: "/usr/sbin", shell: "/usr/sbin/nologin" },
  { name: "bin", uid: 2, gid: 2, gecos: "bin", home: "/bin", shell: "/usr/sbin/nologin" },
  { name: "sys", uid: 3, gid: 3, gecos: "sys", home: "/dev", shell: "/usr/sbin/nologin" },
  { name: "sync", uid: 4, gid: 65534, gecos: "sync", home: "/bin", shell: "/bin/sync" },
  { name: "www-data", uid: 33, gid: 33, gecos: "www-data", home: "/var/www", shell: "/usr/sbin/nologin" },
  { name: "backup", uid: 34, gid: 34, gecos: "backup", home: "/var/backups", shell: "/usr/sbin/nologin" },
  { name: "relay", uid: 35, gid: 35, gecos: "relay service", home: "/var/lib/relay", shell: "/usr/sbin/nologin" },
  { name: "courier", uid: 36, gid: 36, gecos: "courier service", home: "/var/lib/courier", shell: "/usr/sbin/nologin" },
  { name: "backupbot", uid: 37, gid: 37, gecos: "recovery backup bot", home: "/var/lib/backupbot", shell: "/usr/sbin/nologin" },
  { name: "handoffd", uid: 38, gid: 38, gecos: "handoff daemon", home: "/var/lib/handoffd", shell: "/usr/sbin/nologin" },
];

const SYSTEM_GROUPS: GroupRecord[] = [
  { name: "root", gid: 0, members: [] },
  { name: "daemon", gid: 1, members: [] },
  { name: "bin", gid: 2, members: [] },
  { name: "sys", gid: 3, members: [] },
  { name: "adm", gid: 4, members: [] },
  { name: "tty", gid: 5, members: [] },
  { name: "disk", gid: 6, members: [] },
  { name: "www-data", gid: 33, members: [] },
  { name: "backup", gid: 34, members: ["backupbot"] },
  { name: "relay", gid: 35, members: [] },
  { name: "courier", gid: 36, members: [] },
  { name: "backupbot", gid: 37, members: [] },
  { name: "handoffd", gid: 38, members: [] },
  { name: "nogroup", gid: 65534, members: [] },
  { name: "ops", gid: 2000, members: ["tilde4", "tilde5"] },
  { name: "security", gid: 2001, members: ["relay"] },
  { name: "operators", gid: 2002, members: ["tilde7", "relay"] },
  { name: "handoff", gid: 2003, members: ["tilde8", "courier"] },
  { name: "restore", gid: 2004, members: ["tilde15", "backupbot"] },
];

export class UserManager {
  private users = new Map<string, UserRecord>();
  private usersByUid = new Map<number, UserRecord>();
  private groups = new Map<string, GroupRecord>();
  private groupsByGid = new Map<number, GroupRecord>();

  constructor() {
    for (const u of SYSTEM_USERS) this.addUser(u);
    for (const g of SYSTEM_GROUPS) this.addGroup(g);
    for (let i = 0; i < 16; i++) {
      const name = `tilde${i}`;
      this.addGroup({ name, gid: 1000 + i, members: [] });
      this.addUser({
        name,
        uid: 1000 + i,
        gid: 1000 + i,
        gecos: `TILDE operator ${String(i).padStart(2, "0")}`,
        home: `/home/${name}`,
        shell: "/bin/bash",
      });
    }
  }

  addUser(u: UserRecord): void {
    this.addUserRecord(u);
  }

  private addGroup(g: GroupRecord) {
    this.groups.set(g.name, g);
    this.groupsByGid.set(g.gid, g);
  }

  addGroupRecord(g: GroupRecord): void {
    if (!this.groups.has(g.name)) this.addGroup(g);
  }

  private addUserRecord(u: UserRecord): void {
    this.users.set(u.name, u);
    this.usersByUid.set(u.uid, u);
  }

  getUser(name: string): UserRecord | undefined {
    return this.users.get(name);
  }

  getUserByUid(uid: number): UserRecord | undefined {
    return this.usersByUid.get(uid);
  }

  getGroup(name: string): GroupRecord | undefined {
    return this.groups.get(name);
  }

  getGroupByGid(gid: number): GroupRecord | undefined {
    return this.groupsByGid.get(gid);
  }

  allUsers(): UserRecord[] {
    return [...this.users.values()].sort((a, b) => a.uid - b.uid);
  }

  allGroups(): GroupRecord[] {
    return [...this.groups.values()].sort((a, b) => a.gid - b.gid);
  }

  groupNamesFor(user: UserRecord): string[] {
    const names = new Set<string>();
    const primary = this.groupsByGid.get(user.gid);
    if (primary) names.add(primary.name);
    for (const g of this.groups.values()) {
      if (g.members.includes(user.name)) names.add(g.name);
    }
    return [...names];
  }

  identity(user: UserRecord): Identity {
    return {
      name: user.name,
      uid: user.uid,
      gid: user.gid,
      groupNames: this.groupNamesFor(user),
    };
  }

  uidFor(name: string): number {
    return this.users.get(name)?.uid ?? 65534;
  }

  gidFor(name: string): number {
    return this.groups.get(name)?.gid ?? 65534;
  }

  primaryGroupName(userName: string): string {
    const u = this.users.get(userName);
    if (!u) return "nogroup";
    return this.groupsByGid.get(u.gid)?.name ?? "nogroup";
  }

  passwdText(): string {
    return this.allUsers()
      .map((u) => `${u.name}:x:${u.uid}:${u.gid}:${u.gecos}:${u.home}:${u.shell}`)
      .join("\n") + "\n";
  }

  groupText(): string {
    return this.allGroups()
      .map((g) => `${g.name}:x:${g.gid}:${g.members.join(",")}`)
      .join("\n") + "\n";
  }

  membersOf(groupName: string): string[] {
    const g = this.groups.get(groupName);
    if (!g) return [];
    return [...g.members];
  }
}
