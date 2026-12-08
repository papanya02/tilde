/**
 * Campaign credential data — implementation detail only.
 * These values must never be rendered in mission descriptions, sidebars,
 * level lists or hints. They are revealed only through virtual system data.
 *
 * This is an educational wargame, not a secure authentication system.
 */
export const INITIAL_ACCOUNT = "tilde0";
export const INITIAL_PASSWORD = "tilde0";

export const ACCOUNT_PASSWORDS: Record<string, string> = {
  tilde0: "tilde0",
  tilde1: "mossy-window-73",
  tilde2: "orbit-lantern-28",
  tilde3: "copper-echo-91",
  tilde4: "velvet-river-36",
  tilde5: "quiet-comet-54",
  tilde6: "amber-packet-82",
  tilde7: "paper-fox-19",
  tilde8: "silver-root-63",
  tilde9: "tunnel-clock-47",
  tilde10: "frozen-signal-25",
  tilde11: "marble-dns-84",
  tilde12: "shadow-cron-31",
  tilde13: "broken-commit-68",
  tilde14: "night-shift-52",
  tilde15: "green-archive-97",
  tilde16: "TILDE{you_found_the_way}",
};

export const FINAL_FLAG = "TILDE{you_found_the_way}";

export function passwordFor(account: string): string | undefined {
  return ACCOUNT_PASSWORDS[account];
}

export function nextAccountPassword(nextAccount: string | undefined): string | undefined {
  return nextAccount ? ACCOUNT_PASSWORDS[nextAccount] : undefined;
}
