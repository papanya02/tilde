import { describe, expect, it } from "vitest";
import { parseSshCommand } from "../src/engine/ssh/SSHClient";
import { authenticate } from "../src/engine/ssh/Authentication";
import { passwordFor } from "../src/challenges/credentials";

describe("ssh client", () => {
  it("parses user@host and port", () => {
    expect(parseSshCommand(["tilde0@tilde.local", "-p", "2222"])).toEqual({
      request: { username: "tilde0", host: "tilde.local", port: 2222 },
    });
  });

  it("supports -l and default ports", () => {
    expect(parseSshCommand(["-l", "tilde3", "tilde"])).toEqual({
      request: { username: "tilde3", host: "tilde", port: 22 },
    });
  });

  it("reports missing hosts and invalid ports", () => {
    expect(parseSshCommand([]).error).toContain("usage");
    expect(parseSshCommand(["host", "-p", "abc"]).error).toContain("requires an argument");
  });
});

describe("ssh authentication", () => {
  it("accepts the correct password for an unlocked account", () => {
    for (const account of ["tilde0", "tilde1", "tilde15"]) {
      expect(
        authenticate(account, passwordFor(account)!, { known: true, unlocked: true }).ok,
      ).toBe(true);
    }
  });

  it("rejects bad passwords and locked or unknown accounts", () => {
    expect(
      authenticate("tilde1", "wrong", { known: true, unlocked: true }),
    ).toMatchObject({ ok: false, fatal: false });
    expect(
      authenticate("tilde1", passwordFor("tilde1")!, { known: true, unlocked: false }),
    ).toMatchObject({ ok: false, fatal: true });
    expect(
      authenticate("guest", "guest", { known: false, unlocked: false }),
    ).toMatchObject({ ok: false, fatal: true });
  });
});
