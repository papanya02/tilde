import { useEffect, useRef, useState } from "react";
import { Terminal } from "@xterm/xterm";
import { FitAddon } from "@xterm/addon-fit";
import { WebLinksAddon } from "@xterm/addon-web-links";
import "@xterm/xterm/css/xterm.css";
import type { ProgressManager } from "../../persistence/ProgressManager";
import { TerminalSession } from "../../engine/terminal/TerminalSession";
import { ScenarioSession } from "../../academy/runtime/ScenarioSession";
import type { BrowserSimulationRuntime } from "../../academy/runtime/BrowserSimulationRuntime";

interface TerminalViewProps {
  progress: ProgressManager;
  onGameChange: () => void;
  onConnectionChange?: (account: string | null) => void;
  academyRuntime?: BrowserSimulationRuntime;
}

function toCrlf(text: string): string {
  return text.replace(/\r?\n/g, "\r\n");
}

export function TerminalView({ progress, onGameChange, onConnectionChange, academyRuntime }: TerminalViewProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const termRef = useRef<Terminal | null>(null);
  const sessionRef = useRef<TerminalSession | ScenarioSession | null>(null);
  const insertRef = useRef<(text: string) => void>(() => {});
  const clearRef = useRef<() => void>(() => {});
  const disconnectRef = useRef<() => void>(() => {});
  const [connectedAccount, setConnectedAccount] = useState<string | null>(null);
  const [connected, setConnected] = useState(false);

  useEffect(() => {
    if (!containerRef.current) return;
    const term = new Terminal({
      fontFamily: "'JetBrains Mono', 'IBM Plex Mono', 'Fira Code', monospace",
      fontSize: 14,
      lineHeight: 1.0,
      letterSpacing: 0,
      cursorBlink: true,
      cursorStyle: "block",
      scrollback: 6000,
      convertEol: false,
      allowTransparency: false,
      theme: {
        background: "#020403",
        foreground: "#D8E4DC",
        cursor: "#39FF88",
        cursorAccent: "#020403",
        selectionBackground: "#193D29",
        selectionForeground: "#EFFFF4",
        black: "#0B120D",
        red: "#FF6B7A",
        green: "#39FF88",
        yellow: "#D6E58A",
        blue: "#64B5FF",
        magenta: "#C792EA",
        cyan: "#5CE1E6",
        white: "#D8E4DC",
        brightBlack: "#3B4A40",
        brightRed: "#FF8D98",
        brightGreen: "#79FFAE",
        brightYellow: "#EDF5B5",
        brightBlue: "#93CCFF",
        brightMagenta: "#E0B6F5",
        brightCyan: "#9BF3F5",
        brightWhite: "#FFFFFF",
      },
    });
    const fit = new FitAddon();
    term.loadAddon(fit);
    term.loadAddon(new WebLinksAddon());
    term.open(containerRef.current);
    termRef.current = term;
    const compact = (containerRef.current?.clientWidth ?? 900) < 520;

    let disposed = false;
    let buffer = "";
    let cursor = 0;
    let passwordBuffer = "";

    let session: TerminalSession | ScenarioSession;
    const stateChange = () => {
      if (disposed) return;
      setConnected(session.mode === "connected");
      setConnectedAccount(session.connectedAccount);
      onConnectionChange?.(session.connectedAccount);
      onGameChange();
    };
    session = academyRuntime
      ? new ScenarioSession(academyRuntime, stateChange)
      : new TerminalSession({ progress, compact, onStateChange: stateChange });
    sessionRef.current = session;

    const write = (text: string) => {
      if (text) term.write(toCrlf(text));
    };

    const renderLine = () => {
      term.write("\r\x1b[K" + session.prompt() + buffer);
      const back = buffer.length - cursor;
      if (back > 0) term.write(`\x1b[${back}D`);
    };

    const newPrompt = () => {
      term.write(session.prompt());
    };

    const resetLine = () => {
      buffer = "";
      cursor = 0;
      passwordBuffer = "";
    };

    const submit = () => {
      term.write("\r\n");
      const input = session.isPasswordPrompt ? passwordBuffer : buffer;
      resetLine();
      const outcome = session.isPasswordPrompt
        ? session.submitPassword(input)
        : session.submit(input);
      if (outcome.clear) {
        term.clear();
        term.write(session.prompt());
        return;
      }
      write(outcome.output);
      newPrompt();
    };

    const cancel = () => {
      term.write("^C\r\n");
      if (session.isPasswordPrompt) {
        session.cancelAuth();
      }
      resetLine();
      newPrompt();
    };

    const clearScreen = () => {
      term.clear();
      term.write(session.prompt() + buffer);
      const back = buffer.length - cursor;
      if (back > 0) term.write(`\x1b[${back}D`);
    };

    const insertText = (text: string) => {
      if (session.isPasswordPrompt) {
        passwordBuffer += text;
        return;
      }
      const clean = text.replace(/[\x00-\x1f\x7f]/g, "");
      buffer = buffer.slice(0, cursor) + clean + buffer.slice(cursor);
      cursor += clean.length;
      renderLine();
    };
    insertRef.current = insertText;
    clearRef.current = clearScreen;
    disconnectRef.current = () => {
      if (session.mode !== "connected") return;
      session.forceDisconnect();
      write("Connection to tilde.local closed.\n");
      newPrompt();
    };

    term.attachCustomKeyEventHandler((event) => {
      if (event.type !== "keydown") return true;
      if (event.ctrlKey && event.shiftKey && event.key.toLowerCase() === "c") {
        const selection = term.getSelection();
        if (selection && navigator.clipboard) void navigator.clipboard.writeText(selection);
        return false;
      }
      if (event.ctrlKey && event.shiftKey && event.key.toLowerCase() === "v") {
        if (navigator.clipboard) {
          void navigator.clipboard.readText().then((text) => {
            if (text) term.paste(text);
          });
        }
        return false;
      }
      return true;
    });

    const dataDisposable = term.onData((raw) => {
      const data = raw.replace(/\x1b\[20[01]~/g, "");
      if (data === "") return;

      if (data === "\r") {
        submit();
        return;
      }
      if (data === "\x7f" || data === "\b") {
        if (session.isPasswordPrompt) {
          passwordBuffer = passwordBuffer.slice(0, -1);
          return;
        }
        if (cursor > 0) {
          buffer = buffer.slice(0, cursor - 1) + buffer.slice(cursor);
          cursor--;
          renderLine();
        }
        return;
      }
      if (data === "\u0003") {
        cancel();
        return;
      }
      if (data === "\u000c") {
        clearScreen();
        return;
      }
      if (data === "\t") {
        return;
      }
      if (data === "\x1b[A") {
        if (session.isPasswordPrompt) return;
        const previous = session.historyUp();
        if (previous !== null) {
          buffer = previous;
          cursor = buffer.length;
          renderLine();
        }
        return;
      }
      if (data === "\x1b[B") {
        if (session.isPasswordPrompt) return;
        const next = session.historyDown();
        if (next !== null) {
          buffer = next;
          cursor = buffer.length;
          renderLine();
        }
        return;
      }
      if (data === "\x1b[C") {
        if (!session.isPasswordPrompt && cursor < buffer.length) {
          cursor++;
          term.write("\x1b[C");
        }
        return;
      }
      if (data === "\x1b[D") {
        if (!session.isPasswordPrompt && cursor > 0) {
          cursor--;
          term.write("\x1b[D");
        }
        return;
      }
      if (data === "\x1b[H" || data === "\x1b[1~") {
        if (!session.isPasswordPrompt) {
          cursor = 0;
          renderLine();
        }
        return;
      }
      if (data === "\x1b[F" || data === "\x1b[4~") {
        if (!session.isPasswordPrompt) {
          cursor = buffer.length;
          renderLine();
        }
        return;
      }
      if (data === "\x1b[3~") {
        if (!session.isPasswordPrompt && cursor < buffer.length) {
          buffer = buffer.slice(0, cursor) + buffer.slice(cursor + 1);
          renderLine();
        }
        return;
      }
      if (data.startsWith("\x1b")) return;

      const printable = data.replace(/[\x00-\x1f\x7f]/g, "");
      if (!printable) return;
      if (session.isPasswordPrompt) {
        passwordBuffer += printable;
        return;
      }
      buffer = buffer.slice(0, cursor) + printable + buffer.slice(cursor);
      cursor += printable.length;
      term.write(printable);
    });

    write(session.banner());
    newPrompt();
    term.focus();

    const resize = () => {
      try {
        fit.fit();
      } catch {
        /* container may be hidden */
      }
    };
    const observer = new ResizeObserver(resize);
    observer.observe(containerRef.current);
    window.addEventListener("resize", resize);
    setTimeout(resize, 40);

    // The webfont may load after the terminal measures its cell grid.
    if (document.fonts) {
      void document.fonts.ready.then(() => {
        if (disposed) return;
        resize();
        term.refresh(0, term.rows - 1);
      });
    }

    return () => {
      disposed = true;
      observer.disconnect();
      window.removeEventListener("resize", resize);
      dataDisposable.dispose();
      term.dispose();
      termRef.current = null;
      sessionRef.current = null;
    };
    // The terminal is intentionally created once per mounted game session.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <section className="terminal-panel">
      <div className="terminal-header">
        <div className="terminal-tab">
          <span className="terminal-dots" aria-hidden="true">
            <span className="traffic red" />
            <span className="traffic yellow" />
            <span className="traffic green" />
          </span>
          <span className={`terminal-led ${connected ? "live" : ""}`} />
          <span className="terminal-title">
            {connectedAccount ? `${connectedAccount}@tilde` : "guest@tilde-client"}
          </span>
          <span className="terminal-mode">{connected ? "SSH SESSION" : "LOCAL CLIENT"}</span>
        </div>
        <div className="terminal-actions">
          {connected && (
            <button className="terminal-button" onClick={() => disconnectRef.current()}>
              disconnect
            </button>
          )}
          <button className="terminal-button" onClick={() => clearRef.current()}>
            clear
          </button>
        </div>
      </div>
      <div className="terminal-stage">
        <div
          className="terminal-xterm"
          ref={containerRef}
          onClick={() => termRef.current?.focus()}
          aria-label="TILDE interactive terminal"
        />
      </div>
      <div className="mobile-keys" aria-label="Touch terminal keys">
        {["/", "-", "|", ">", "~", "$"].map((key) => (
          <button key={key} className="mobile-key" onClick={() => insertRef.current(key)}>
            {key}
          </button>
        ))}
        <button className="mobile-key wide" onClick={() => insertRef.current(" ")}>
          space
        </button>
      </div>
    </section>
  );
}
