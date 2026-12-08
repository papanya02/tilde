import { GITHUB_REPO_URL } from "../config";

const ESC = "\x1b[";
const RESET = `${ESC}0m`;
const GREEN = `${ESC}1;32m`;
const GREEN_DIM = `${ESC}32m`;
const GREEN_FAINT = `${ESC}2;32m`;
const WHITE = `${ESC}1;37m`;
const DIM = `${ESC}2;37m`;
const CYAN = `${ESC}36m`;

const TITLE = String.raw`████████╗██╗██╗     ██████╗ ███████╗
╚══██╔══╝██║██║     ██╔══██╗██╔════╝
   ██║   ██║██║     ██║  ██║█████╗
   ██║   ██║██║     ██║  ██║██╔══╝
   ██║   ██║███████╗██████╔╝███████╗
   ╚═╝   ╚═╝╚══════╝╚═════╝ ╚══════╝`;

/* Narrow variant for phones and side-by-side terminals: max line 41 cols. */
const TITLE_SMALL = String.raw`████  ██  ██    ███   ████
 ██   ██  ██    ██ █  ██
 ██   ██  ██    ██ █  ███
 ██   ██  ██    ██ █  ██
 ██   ██  ████  ███   ████`;

function scene(lines: [string, string], tag: string): string {
  const width = 38;
  const fit = (line: string) => line.slice(0, width).padEnd(width, " ");
  const lid = "_".repeat(width + 6);
  const empty = " ".repeat(width + 4);
  return [
    `      .          *           .          *`,
    `  *       ${lid}       .`,
    `      .   /${empty}\\   *`,
    `         |  ${fit(lines[0])}  |`,
    `         |  ${fit(lines[1])}  |`,
    `          \\${lid}/`,
    `              \\    |    |    |    /`,
    `               \\___|____|____|___/`,
    `   .        ${tag}        *`,
  ].join("\n");
}

function rule(): string {
  return `${GREEN_FAINT}${"─".repeat(52)}${RESET}`;
}

function compactRule(): string {
  return `${GREEN_FAINT}  ${"─".repeat(40)}${RESET}`;
}

/* Hard terminals do not reflow prose; wrap the MOTD ourselves on narrow screens. */
function wrapText(text: string, width: number): string {
  return text
    .split("\n")
    .map((line) => {
      if (line.length <= width) return line;
      const lines: string[] = [];
      let current = "";
      for (const word of line.split(" ")) {
        if (!current) current = word;
        else if (current.length + 1 + word.length <= width) current += ` ${word}`;
        else {
          lines.push(current);
          current = word;
        }
      }
      lines.push(current);
      return lines.join("\n");
    })
    .join("\n");
}

export function localBanner(compact = false): string {
  if (compact) {
    return [
      "",
      `${GREEN}${TITLE_SMALL}${RESET}`,
      "",
      `  ${WHITE}tilde${RESET} is a browser Linux wargame.`,
      `  Recover the handover, one account`,
      `  at a time.`,
      "",
      compactRule(),
      `  ${DIM}source${RESET}`,
      `  ${CYAN}${GITHUB_REPO_URL}${RESET}`,
      `  ${DIM}host${RESET}    tilde.local:2222`,
      `  ${DIM}login${RESET}   tilde0 / tilde0`,
      compactRule(),
      "",
      `  ${GREEN}ssh tilde0@tilde.local -p 2222${RESET}`,
      `  ${GREEN}help${RESET}   ${DIM}client help${RESET}`,
      "",
    ].join("\n");
  }

  return [
    "",
    `${GREEN}${TITLE}${RESET}`,
    `${GREEN_DIM}${scene(
      ["~ $ ssh tilde0@tilde.local", "> access granted_"],
      "N I G H T   S H I F T",
    )}${RESET}`,
    "",
    `  ${WHITE}tilde${RESET} is a browser-based Linux wargame.`,
    `  Recover the handover. One account at a time.`,
    "",
    rule(),
    `  ${DIM}source${RESET}   ${CYAN}${GITHUB_REPO_URL}${RESET}`,
    `  ${DIM}host${RESET}     tilde.local:2222`,
    `  ${DIM}login${RESET}    tilde0 / tilde0`,
    rule(),
    "",
    `  ${GREEN}ssh tilde0@tilde.local -p 2222${RESET}   ${DIM}begin${RESET}`,
    `  ${GREEN}help${RESET}                              ${DIM}client help${RESET}`,
    "",
  ].join("\n");
}

export function remoteBanner(
  account: string,
  motd: string,
  details: { lastLogin: string; system: string; hostname: string },
  compact = false,
): string {
  if (compact) {
    const lastLogin = details.lastLogin.replace(/\s+from\s+\S+$/, "");
    return [
      "",
      `${GREEN}${TITLE_SMALL}${RESET}`,
      "",
      `  ${WHITE}access granted${RESET}`,
      `  ${GREEN}${account}@tilde${RESET} ${DIM}· ${details.system}${RESET}`,
      compactRule(),
      `  ${DIM}last login${RESET}  ${lastLogin}`,
      `  ${DIM}source${RESET}`,
      `  ${CYAN}${GITHUB_REPO_URL}${RESET}`,
      compactRule(),
      "",
      wrapText(motd.trimEnd(), 40),
      "",
      `${GREEN_DIM}  tip:${RESET} ${WHITE}help${RESET} commands · ${WHITE}exit${RESET} disconnect`,
      "",
    ].join("\n");
  }

  return [
    "",
    `${GREEN}${TITLE}${RESET}`,
    `${GREEN_DIM}${scene(
      [`~ $ ssh ${account}@tilde.local`, `> session open_`],
      "N I G H T   S H I F T",
    )}${RESET}`,
    "",
    `  ${WHITE}access granted${RESET}  ${DIM}//${RESET}  ${GREEN}${account}@tilde${RESET}`,
    rule(),
    `  ${DIM}last login${RESET}  ${details.lastLogin}`,
    `  ${DIM}system${RESET}      ${details.system}`,
    `  ${DIM}hostname${RESET}    ${details.hostname}`,
    `  ${DIM}source${RESET}      ${CYAN}${GITHUB_REPO_URL}${RESET}`,
    rule(),
    "",
    motd.trimEnd(),
    "",
    `${GREEN_DIM}  tip:${RESET} type ${WHITE}help${RESET} for commands · ${WHITE}exit${RESET} to disconnect`,
    "",
  ].join("\n");
}

export function stripAnsi(text: string): string {
  // eslint-disable-next-line no-control-regex
  return text.replace(/\x1b\[[0-9;]*m/g, "");
}
