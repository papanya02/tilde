import type { Command } from "../shell/ExecutionContext";
import { fail, ok } from "../shell/ExecutionContext";
import { parseSymbolicMode } from "../filesystem/Permissions";
import { fsFail, simpleError } from "./helpers";

export const whoami: Command = {
  name: "whoami",
  usage: "whoami",
  description: "Print the current user name.",
  run(ctx) {
    return ok(`${ctx.user.name}\n`);
  },
};

function idLine(ctx: Parameters<Command["run"]>[0], userName: string): string | undefined {
  const user = ctx.users.getUser(userName);
  if (!user) return undefined;
  const groups = ctx.users.groupNamesFor(user);
  const rendered = groups
    .map((name) => `${ctx.users.gidFor(name)}(${name})`)
    .join(",");
  return `uid=${user.uid}(${user.name}) gid=${user.gid}(${ctx.users.primaryGroupName(user.name)}) groups=${rendered}\n`;
}

export const id: Command = {
  name: "id",
  usage: "id [user]",
  description: "Print user and group information.",
  run(ctx, args) {
    const name = args[0] ?? ctx.user.name;
    const line = idLine(ctx, name);
    if (!line) return simpleError(`id: '${name}': no such user`);
    return ok(line);
  },
};

export const groups: Command = {
  name: "groups",
  usage: "groups [user ...]",
  description: "Print group memberships.",
  run(ctx, args) {
    const names = args.length ? args : [ctx.user.name];
    let out = "";
    for (const name of names) {
      const user = ctx.users.getUser(name);
      if (!user) return simpleError(`groups: '${name}': no such user`);
      out += `${name} : ${ctx.users.groupNamesFor(user).join(" ")}\n`;
    }
    return ok(out);
  },
};

export const getent: Command = {
  name: "getent",
  usage: "getent passwd|group|hosts [key]",
  description: "Query the system administrative databases.",
  run(ctx, args) {
    const database = args[0];
    const key = args[1];
    if (!database) return fail("Usage: getent database [key ...]");
    if (database === "passwd") {
      if (!key) return ok(ctx.users.passwdText());
      const user = ctx.users.getUser(key);
      if (!user) return { code: 2 };
      return ok(`${user.name}:x:${user.uid}:${user.gid}:${user.gecos}:${user.home}:${user.shell}\n`);
    }
    if (database === "group") {
      if (!key) return ok(ctx.users.groupText());
      const group = ctx.users.getGroup(key);
      if (!group) return { code: 2 };
      return ok(`${group.name}:x:${group.gid}:${group.members.join(",")}\n`);
    }
    if (database === "hosts") {
      if (!key) {
        let out = "";
        for (const record of ctx.system.network.dnsRecords) {
          out += `${record.address}          ${record.name}\n`;
        }
        return ok(out);
      }
      const record = ctx.system.network.dnsRecords.find(
        (entry) => entry.name.toLowerCase() === key.toLowerCase(),
      );
      if (!record) return { code: 2 };
      return ok(`${record.address}          ${record.name}\n`);
    }
    if (database === "networks" || database === "services") {
      return { code: 2 };
    }
    return simpleError(`Unknown database: ${database}`);
  },
};

export const chmod: Command = {
  name: "chmod",
  usage: "chmod mode file ...",
  description: "Change file mode bits.",
  run(ctx, args) {
    if (args.length < 2) return fail("chmod: missing operand");
    const spec = args[0];
    const numeric = /^[0-7]{3,4}$/.test(spec);
    const symbolic = /^[ugoa]*[+\-=][rwx]*$/.test(spec);
    if (!numeric && !symbolic) return simpleError(`chmod: invalid mode: '${spec}'`);
    let stderr = "";
    for (const name of args.slice(1)) {
      if (name === "--") continue;
      try {
        const resolved = ctx.vfs.resolve(name, ctx.identity, ctx.shell.cwd, ctx.shell.home);
        if (numeric) {
          ctx.vfs.chmod(resolved.path, ctx.identity, parseInt(spec, 8));
        } else {
          ctx.vfs.chmod(
            resolved.path,
            ctx.identity,
            parseSymbolicMode(resolved.node.mode, spec),
          );
        }
      } catch (error) {
        stderr += fsFail("chmod", name, error).stderr;
      }
    }
    return { stderr, code: stderr ? 1 : 0 };
  },
};

export const chown: Command = {
  name: "chown",
  usage: "chown owner[:group] file ...",
  description: "Change file owner and group.",
  run(ctx, args) {
    if (args.length < 2) return fail("chown: missing operand");
    const [owner, group] = args[0].split(":");
    let stderr = "";
    for (const name of args.slice(1)) {
      if (name === "--") continue;
      try {
        const resolved = ctx.vfs.resolve(name, ctx.identity, ctx.shell.cwd, ctx.shell.home);
        ctx.vfs.chown(resolved.path, ctx.identity, owner || undefined, group || undefined);
      } catch (error) {
        stderr += fsFail("chown", name, error).stderr;
      }
    }
    return { stderr, code: stderr ? 1 : 0 };
  },
};
