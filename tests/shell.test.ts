import { describe, expect, it } from "vitest";
import { tokenize, parseLine } from "../src/engine/shell/Tokenizer";

describe("shell tokenizer", () => {
  it("keeps quoted filenames together", () => {
    const result = parseLine('cat "/srv/records/night shift/handoff key.txt"');
    expect(result.parsed?.pipelines[0].commands[0].tokens).toEqual([
      "cat",
      "/srv/records/night shift/handoff key.txt",
    ]);
  });

  it("handles single quotes and escapes", () => {
    const parsed = tokenize(String.raw`echo 'a $HOME b' c\ d`).pipelines[0].commands[0];
    expect(parsed.tokens).toEqual(["echo", "a $HOME b", "c d"]);
  });

  it("expands variables and tilde", () => {
    const parsed = tokenize("cat $HOME/notes ~/x", { HOME: "/home/tilde1" }).pipelines[0]
      .commands[0];
    expect(parsed.tokens).toEqual(["cat", "/home/tilde1/notes", "/home/tilde1/x"]);
  });

  it("supports pipelines, &&, semicolons and redirects", () => {
    const result = parseLine("cat file | grep x > out 2>/dev/null && echo ok; pwd");
    const pipelines = result.parsed!.pipelines;
    expect(pipelines).toHaveLength(3);
    expect(result.parsed!.operators).toEqual(["&&", ";"]);
    expect(pipelines[0].commands).toHaveLength(2);
    expect(pipelines[0].commands[0].redirects).toEqual([]);
    expect(pipelines[0].commands[1].redirects).toEqual([
      { fd: 1, mode: "write", target: "out" },
      { fd: 2, mode: "write", target: "/dev/null" },
    ]);
  });

  it("supports append redirection and comments", () => {
    const parsed = parseLine("echo hi >> log # trailing comment").parsed!;
    expect(parsed.pipelines[0].commands[0].tokens).toEqual(["echo", "hi"]);
    expect(parsed.pipelines[0].commands[0].redirects).toEqual([
      { fd: 1, mode: "append", target: "log" },
    ]);
  });

  it("rejects unsupported syntax", () => {
    expect(parseLine("echo ok || echo no").error).toBeTruthy();
    expect(parseLine("(echo x)").error).toBeTruthy();
    expect(parseLine("cat >").error).toBeTruthy();
  });
});
