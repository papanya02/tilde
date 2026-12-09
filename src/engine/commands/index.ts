import type { Command } from "../shell/ExecutionContext";
import {
  cat,
  cd,
  clear,
  cp,
  echo,
  env,
  exit,
  exportCommand,
  head,
  help,
  history,
  ls,
  man,
  mkdir,
  mv,
  pwd,
  rm,
  tail,
  touch,
  wc,
  which,
} from "./core";
import { cut, file, find, grep, sed, sort, stat, uniq, xxd } from "./search";
import { chmod, chown, getent, groups, id, whoami } from "./users";
import {
  crontab,
  curl,
  date,
  dig,
  hostname,
  ip,
  journalctl,
  last,
  ps,
  ss,
  systemctl,
  uname,
} from "./system";
import { gunzip, gzip, tar } from "./archive";
import { git } from "./git";
import { md5sum } from "./md5sum";

const list: Command[] = [
  pwd,
  cd,
  ls,
  cat,
  touch,
  mkdir,
  cp,
  mv,
  rm,
  head,
  tail,
  wc,
  echo,
  find,
  grep,
  file,
  stat,
  sort,
  uniq,
  cut,
  sed,
  xxd,
  whoami,
  id,
  groups,
  getent,
  chmod,
  chown,
  uname,
  hostname,
  date,
  last,
  ps,
  systemctl,
  journalctl,
  crontab,
  ip,
  ss,
  dig,
  curl,
  tar,
  gzip,
  gunzip,
  git,
  md5sum,
  env,
  exportCommand,
  history,
  clear,
  help,
  man,
  which,
  exit,
];

export const commandRegistry: Record<string, Command> = Object.fromEntries(
  list.map((command) => [command.name, command]),
);

// `export` is a shell builtin in real bash; keep its natural command name.
commandRegistry.export = { ...exportCommand, name: "export" };

export const COMMAND_NAMES = Object.keys(commandRegistry).sort();
