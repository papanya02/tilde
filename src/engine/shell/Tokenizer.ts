export interface Redirection {
  fd: 1 | 2;
  mode: "write" | "append";
  target: string;
}

export interface ParsedCommand {
  tokens: string[];
  redirects: Redirection[];
}

export interface Pipeline {
  commands: ParsedCommand[];
}

export interface ParsedLine {
  pipelines: Pipeline[];
  operators: ("&&" | ";")[];
}

type LexToken =
  | { type: "word"; value: string }
  | { type: "op"; value: "|" | "&&" | ";" }
  | { type: "redirect"; fd: 1 | 2; mode: "write" | "append" };

class LexError extends Error {}

const SPECIAL = new Set(["|", "&", ";", "<", ">", "(", ")", "\n"]);

function expandVariables(text: string, env: Record<string, string>): string {
  let out = "";
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (ch !== "$") {
      out += ch;
      continue;
    }
    if (text[i + 1] === "{") {
      const end = text.indexOf("}", i + 2);
      if (end === -1) {
        out += ch;
        continue;
      }
      const name = text.slice(i + 2, end);
      out += env[name] ?? "";
      i = end;
      continue;
    }
    const match = /^[A-Za-z_][A-Za-z0-9_]*|^\?|^\d/.exec(text.slice(i + 1));
    if (!match) {
      out += ch;
      continue;
    }
    out += env[match[0]] ?? "";
    i += match[0].length;
  }
  return out;
}

function lex(line: string, env: Record<string, string>): LexToken[] {
  const tokens: LexToken[] = [];
  let word = "";
  let hasWord = false;
  let i = 0;

  const pushWord = () => {
    if (!hasWord) return;
    tokens.push({ type: "word", value: word });
    word = "";
    hasWord = false;
  };

  const readDollar = (): string => {
    if (line[i] !== "$") return "";
    if (line[i + 1] === "{") {
      const end = line.indexOf("}", i + 2);
      if (end === -1) return "$";
      const name = line.slice(i + 2, end);
      i = end + 1;
      return env[name] ?? "";
    }
    const match = /^[A-Za-z_][A-Za-z0-9_]*|^\?|^\d/.exec(line.slice(i + 1));
    if (!match) {
      i++;
      return "$";
    }
    i += 1 + match[0].length;
    return env[match[0]] ?? "";
  };

  while (i < line.length) {
    const ch = line[i];

    if (ch === "'") {
      hasWord = true;
      i++;
      while (i < line.length && line[i] !== "'") {
        word += line[i++];
      }
      if (line[i] === "'") i++;
      continue;
    }

    if (ch === '"') {
      hasWord = true;
      i++;
      while (i < line.length && line[i] !== '"') {
        if (line[i] === "\\" && i + 1 < line.length) {
          const next = line[i + 1];
          if (next === '"' || next === "\\" || next === "$" || next === "`") {
            word += next;
            i += 2;
            continue;
          }
        }
        if (line[i] === "$") {
          word += readDollar();
          continue;
        }
        word += line[i++];
      }
      if (line[i] === '"') i++;
      continue;
    }

    if (ch === "\\") {
      if (i + 1 < line.length) {
        word += line[i + 1];
        hasWord = true;
        i += 2;
      } else {
        i++;
      }
      continue;
    }

    if (ch === "#" && !hasWord) {
      break;
    }

    if (ch === " " || ch === "\t" || ch === "\r") {
      pushWord();
      i++;
      continue;
    }

    if (ch === ">") {
      pushWord();
      const mode = line[i + 1] === ">" ? "append" : "write";
      i += mode === "append" ? 2 : 1;
      tokens.push({ type: "redirect", fd: 1, mode });
      continue;
    }

    if (ch === "<") {
      throw new LexError("syntax error near unexpected token `<`");
    }

    if (ch === "2" && line[i + 1] === ">" && !hasWord) {
      const mode = line[i + 2] === ">" ? "append" : "write";
      i += 2 + (mode === "append" ? 1 : 0);
      tokens.push({ type: "redirect", fd: 2, mode });
      continue;
    }

    if (ch === "1" && line[i + 1] === ">" && !hasWord) {
      const mode = line[i + 2] === ">" ? "append" : "write";
      i += 2 + (mode === "append" ? 1 : 0);
      tokens.push({ type: "redirect", fd: 1, mode });
      continue;
    }

    if (ch === "|") {
      pushWord();
      if (line[i + 1] === "|") throw new LexError("syntax error near unexpected token `||`");
      tokens.push({ type: "op", value: "|" });
      i++;
      continue;
    }

    if (ch === "&") {
      pushWord();
      if (line[i + 1] === "&") {
        tokens.push({ type: "op", value: "&&" });
        i += 2;
        continue;
      }
      throw new LexError("syntax error near unexpected token `&`");
    }

    if (ch === ";") {
      pushWord();
      tokens.push({ type: "op", value: ";" });
      i++;
      continue;
    }

    if (ch === "(" || ch === ")") {
      pushWord();
      throw new LexError(`syntax error near unexpected token \`${ch}\``);
    }

    if (ch === "$") {
      hasWord = true;
      word += readDollar();
      continue;
    }

    if (ch === "~" && !hasWord && (i + 1 === line.length || SPECIAL.has(line[i + 1]) || line[i + 1] === " " || line[i + 1] === "/" || line[i + 1] === "\t")) {
      word += env.HOME ?? "~";
      hasWord = true;
      i++;
      continue;
    }

    word += ch;
    hasWord = true;
    i++;
  }
  pushWord();
  return tokens;
}

export function tokenize(line: string, env: Record<string, string> = {}): ParsedLine {
  const tokens = lex(line, env);
  const pipelines: Pipeline[] = [];
  const operators: ("&&" | ";")[] = [];
  let commands: ParsedCommand[] = [];
  let current: ParsedCommand = { tokens: [], redirects: [] };
  let expectRedirect: Redirection | null = null;

  const finishCommand = () => {
    if (expectRedirect) throw new LexError("syntax error near unexpected token `newline`");
    if (current.tokens.length > 0) commands.push(current);
    current = { tokens: [], redirects: [] };
  };

  const finishPipeline = () => {
    finishCommand();
    if (commands.length === 0) throw new LexError("syntax error near unexpected token `|`");
    pipelines.push({ commands });
    commands = [];
  };

  for (const token of tokens) {
    if (token.type === "word") {
      if (expectRedirect) {
        expectRedirect.target = token.value;
        expectRedirect = null;
        continue;
      }
      current.tokens.push(token.value);
      continue;
    }
    if (token.type === "redirect") {
      if (expectRedirect) throw new LexError("syntax error near unexpected token `newline`");
      const redirect: Redirection = { fd: token.fd, mode: token.mode, target: "" };
      current.redirects.push(redirect);
      expectRedirect = redirect;
      continue;
    }
    if (token.value === "|") {
      const hadCommand = current.tokens.length > 0;
      finishCommand();
      if (!hadCommand) throw new LexError("syntax error near unexpected token `|`");
      continue;
    }
    // && or ;
    if (current.tokens.length === 0 && commands.length === 0) {
      throw new LexError(`syntax error near unexpected token \`${token.value}\``);
    }
    finishPipeline();
    operators.push(token.value);
  }

  if (expectRedirect) throw new LexError("syntax error near unexpected token `newline`");
  if (current.tokens.length > 0) commands.push(current);
  if (commands.length > 0) pipelines.push({ commands });
  if (pipelines.length === 0) return { pipelines: [], operators: [] };
  if (operators.length === pipelines.length && operators[operators.length - 1] === ";") {
    operators.pop();
  }
  if (operators.length !== pipelines.length - 1) {
    throw new LexError("syntax error: unexpected end of input");
  }
  return { pipelines, operators };
}

export function parseLine(line: string, env: Record<string, string> = {}): { parsed?: ParsedLine; error?: string } {
  try {
    return { parsed: tokenize(line, env) };
  } catch (error) {
    return { error: error instanceof Error ? error.message : "syntax error" };
  }
}
