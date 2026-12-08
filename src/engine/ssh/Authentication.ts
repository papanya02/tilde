import { passwordFor } from "../../challenges/credentials";

export interface AuthOptions {
  known: boolean;
  unlocked: boolean;
}

export type AuthOutcome =
  | { ok: true }
  | { ok: false; message: string; fatal: boolean };

export function authenticate(
  username: string,
  password: string,
  options: AuthOptions,
): AuthOutcome {
  if (!options.known || !options.unlocked) {
    return { ok: false, message: "Permission denied (publickey,password).", fatal: true };
  }
  const expected = passwordFor(username);
  if (expected === undefined || password !== expected) {
    return { ok: false, message: "Permission denied, please try again.", fatal: false };
  }
  return { ok: true };
}
