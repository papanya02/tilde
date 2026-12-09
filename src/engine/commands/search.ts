import type { Command, CommandContext, CommandResult } from "../shell/ExecutionContext";
import { fail, ok } from "../shell/ExecutionContext";
import { VirtualFsError, fileSize } from "../filesystem/VirtualFileSystem";
import type { VNode } from "../../types/filesystem";
import { checkPermission, modeToString } from "../filesystem/Permissions";
import { fsFail, nodeTypeChar, simpleError } from "./helpers";

function globToRegExp(glob: string): RegExp {
  let out = "^";
  for (const ch of glob) {
    if (ch === "*") out += ".*";
    else if (ch === "?") out += ".";
    else if ("\\^$+.()|{}[]".includes(ch)) out += "\\" + ch;
    else out += ch;
  }
  return new RegExp(out + "$");
}

function sizeMatches(size: number, spec: string): boolean {
  const match = /^([+-]?)(\d+)([ckMG]?)$/.exec(spec);
  if (!match) return false;
  const value = Number(match[2]);
  const unit = match[3] || "";
  const bytes =
    unit === "c" ? value : unit === "k" ? value * 1024 : unit === "M" ? value * 1024 * 1024 : unit === "G" ? value * 1024 ** 3 : value * 512;
  if (match[1] === "+") return size > bytes;
  if (match[1] === "-") return size < bytes;
  if (unit === "" || unit === "c") return size === bytes;
  return size > bytes - (unit === "k" ? 1024 : unit === "M" ? 1024 * 1024 : 1024 ** 3) && size <= bytes;
}

interface FindExpr {
  type?: "f" | "d";
  name?: RegExp;
  size?: string;
  user?: string;
  group?: string;
  readable?: boolean;
  executable?: boolean;
  perm?: number;
}

export const find: Command = {
  name: "find",
  usage: "find [path ...] [-type f|d] [-name glob] [-size N[c|k|M]] [-user name] [-group name] [-readable] [-executable]",
  description: "Search for files in a directory hierarchy.",
  run(ctx, args) {
    const paths: string[] = [];
    let i = 0;
    while (i < args.length && !args[i].startsWith("-")) {
      paths.push(args[i++]);
    }
    if (paths.length === 0) paths.push(".");
    const expr: FindExpr = {};
    let maxDepth = Infinity;
    while (i < args.length) {
      const arg = args[i++];
      if (arg === "-type" || arg === "-name" || arg === "-size" || arg === "-user" || arg === "-group" || arg === "-maxdepth" || arg === "-perm") {
        const value = args[i++];
        if (value === undefined) return fail(`find: missing argument to \`${arg}'`);
        if (arg === "-type") {
          if (value !== "f" && value !== "d") return fail(`find: Unknown argument to -type: ${value}`);
          expr.type = value;
        } else if (arg === "-name") expr.name = globToRegExp(value);
        else if (arg === "-size") expr.size = value;
        else if (arg === "-user") expr.user = value;
        else if (arg === "-group") expr.group = value;
        else if (arg === "-maxdepth") maxDepth = Number(value);
        else if (arg === "-perm") {
          if (!/^[0-7]{3,4}$/.test(value)) return fail(`find: invalid mode '${value}'`);
          expr.perm = parseInt(value, 8);
        }
        continue;
      }
      if (arg === "-readable") {
        expr.readable = true;
        continue;
      }
      if (arg === "-executable") {
        expr.executable = true;
        continue;
      }
      if (arg === "-print") continue;
      return fail(`find: unknown predicate \`${arg}'`);
    }

    const matches = (node: VNode): boolean => {
      if (expr.type === "f" && node.type !== "file") return false;
      if (expr.type === "d" && node.type !== "dir") return false;
      if (expr.name && !expr.name.test(node.name)) return false;
      if (expr.size && !sizeMatches(node.type === "file" ? fileSize(node) : 4096, expr.size)) return false;
      if (expr.user && node.owner !== expr.user) return false;
      if (expr.group && node.group !== expr.group) return false;
      if (expr.readable && !checkPermission(node, ctx.identity, "r")) return false;
      if (expr.executable && !checkPermission(node, ctx.identity, "x")) return false;
      if (expr.perm !== undefined && (node.mode & 0o777) !== expr.perm) return false;
      return true;
    };

    let stdout = "";
    let stderr = "";
    let code = 0;
    for (const start of paths) {
      try {
        const base = ctx.vfs.resolve(start, ctx.identity, ctx.shell.cwd, ctx.shell.home);
        const prefix = start;
        const visit = (node: VNode, fullPath: string, depth: number) => {
          if (depth <= maxDepth && matches(node)) {
            const display =
              depth === 0
                ? prefix
                : fullPath.startsWith("/")
                  ? fullPath
                  : prefix === "."
                    ? `./${fullPath.replace(/^\//, "")}`
                    : `${prefix.replace(/\/$/, "")}/${fullPath.replace(/^\//, "")}`;
            stdout += display + "\n";
          }
          if (node.type === "dir" && depth < maxDepth) {
            for (const [name, child] of Object.entries(node.children).sort(([a], [b]) => a.localeCompare(b))) {
              const childPath = `${fullPath === "/" ? "" : fullPath}/${name}`;
              visit(child, childPath, depth + 1);
            }
          }
        };
        visit(base.node, base.path, 0);
      } catch (error) {
        code = 1;
        if (error instanceof VirtualFsError && error.code === "EACCES") {
          stderr += `find: '${start}': Permission denied\n`;
        } else {
          stderr += `find: '${start}': No such file or directory\n`;
        }
      }
    }
    return { stdout, stderr, code };
  },
};

interface GrepOptions { ignoreCase:boolean; lineNumbers:boolean; recursive:boolean; invert:boolean; filesOnly:boolean; quiet:boolean; }
function grepFile(ctx:CommandContext,file:string,patterns:RegExp[],options:GrepOptions,showPrefix:boolean):{out:string;error?:string;matched:boolean}{
  try{
    const read=ctx.vfs.readFile(file,ctx.identity,ctx.shell.cwd,ctx.shell.home);ctx.emit({type:"file-read",path:read.path});
    const lines=read.node.content.split("\n");if(lines[lines.length-1]==="")lines.pop();
    let out="",matched=false;
    lines.forEach((line,index)=>{
      const hit=patterns.some(pattern=>{pattern.lastIndex=0;return pattern.test(line);});
      if(options.invert?!hit:!hit)return;matched=true;
      if(options.quiet)return;
      if(options.filesOnly){out=file+"\n";return;}
      out+=(showPrefix?file+":":"")+(options.lineNumbers?(index+1)+":":"")+line+"\n";
    });
    return {out,matched};
  }catch(error){return {out:"",matched:false,error:fsFail("grep",file,error).stderr};}
}
export const grep:Command={
  name:"grep",usage:"grep [-iqnrvl] [-f pattern-file] pattern [file ...]",description:"Search text for lines matching one or more patterns.",
  run(ctx,args){
    const options:GrepOptions={ignoreCase:false,lineNumbers:false,recursive:false,invert:false,filesOnly:false,quiet:false};
    let patternFile:string|undefined,i=0;
    for(;i<args.length;i++){
      const arg=args[i];if(arg==="--"){i++;break;}if(!arg.startsWith("-")||arg==="-")break;
      for(const flag of arg.slice(1)){
        if(flag==="i")options.ignoreCase=true;else if(flag==="n")options.lineNumbers=true;else if(flag==="r"||flag==="R")options.recursive=true;else if(flag==="v")options.invert=true;else if(flag==="l")options.filesOnly=true;else if(flag==="q")options.quiet=true;
        else if(flag==="f"){patternFile=args[++i];if(!patternFile)return fail("grep: option requires an argument -- 'f'");break;}
        else return fail("grep: invalid option -- '"+flag+"'");
      }
      if(patternFile){i++;break;}
    }
    let patternTexts:string[];
    if(patternFile){
      let source:string;
      if(patternFile==="/dev/stdin")source=ctx.stdin;
      else{try{source=ctx.vfs.readFile(patternFile,ctx.identity,ctx.shell.cwd,ctx.shell.home).node.content;}catch(error){return fsFail("grep",patternFile,error);}}
      patternTexts=source.split("\n").filter(Boolean);
    }else{if(args[i]===undefined)return fail("usage: grep [-iqnrvl] [-f pattern-file] pattern [file ...]");patternTexts=[args[i++]];}
    let patterns:RegExp[];try{patterns=patternTexts.map(value=>new RegExp(value,options.ignoreCase?"i":""));}catch{return fail("grep: Invalid regular expression");}
    const files=args.slice(i);
    if(!files.length){
      const lines=ctx.stdin.split("\n");if(lines[lines.length-1]==="")lines.pop();let out="",matched=false;
      for(let index=0;index<lines.length;index++){
        const hit=patterns.some(pattern=>{pattern.lastIndex=0;return pattern.test(lines[index]);});
        if(options.invert?!hit:!hit){matched=true;if(options.quiet)break;if(!options.filesOnly)out+=(options.lineNumbers?(index+1)+":":"")+lines[index]+"\n";}
      }
      return {stdout:out,code:matched?0:1};
    }
    let stdout="",stderr="",anyMatch=false;
    const searchOne=(file:string,prefix:boolean)=>{const result=grepFile(ctx,file,patterns,options,prefix);stdout+=result.out;if(result.error)stderr+=result.error;anyMatch=anyMatch||result.matched;};
    for(const file of files){
      if(options.recursive){
        try{const resolved=ctx.vfs.resolve(file,ctx.identity,ctx.shell.cwd,ctx.shell.home);if(resolved.node.type==="dir")ctx.vfs.walk(file,ctx.identity,ctx.shell.cwd,ctx.shell.home,(node,path)=>{if(node.type==="file"&&(!options.quiet||!anyMatch))searchOne(path,true);});else searchOne(file,files.length>1);}
        catch(error){stderr+=fsFail("grep",file,error).stderr;}
      }else searchOne(file,files.length>1);
      if(options.quiet&&anyMatch)break;
    }
    return {stdout:options.quiet?"":stdout,stderr,code:stderr?2:anyMatch?0:1};
  },
};

export function describeFile(node: VNode): string {
  if (node.type === "dir") return "directory";
  if (node.type === "symlink") return `symbolic link to ${node.target}`;
  if (node.archive) {
    if (node.archive.kind === "gzip") return "gzip compressed data, from Unix";
    return "POSIX tar archive (GNU)";
  }
  const content = node.content;
  if (content.length === 0) return "empty";
  if (content.startsWith("#!")) {
    const first = content.split("\n")[0];
    const shell = first.includes("bash") ? "Bourne-Again shell script" : "POSIX shell script";
    return `${shell}, ASCII text executable`;
  }
  if (node.name.endsWith(".dat") || node.name.endsWith(".bin")) return "data";
  const printable = content.slice(0, 512).split("").filter((ch) => ch === "\n" || ch === "\t" || (ch >= " " && ch <= "~"));
  const ratio = printable.length / Math.max(1, Math.min(content.length, 512));
  return ratio > 0.85 ? "ASCII text" : "data";
}

export const file: Command = {
  name: "file",
  usage: "file [--] file ...",
  description: "Determine file type.",
  run(ctx, args) {
    const files = args.filter((arg) => arg !== "--");
    if (files.length === 0) return fail("Usage: file [file ...]");
    let stdout = "";
    let stderr = "";
    for (const name of files) {
      try {
        const resolved = ctx.vfs.resolve(name, ctx.identity, ctx.shell.cwd, ctx.shell.home, {
          followFinal: false,
        });
        stdout += `${name}: ${describeFile(resolved.node)}\n`;
      } catch (error) {
        stderr += fsFail("file", name, error).stderr;
      }
    }
    return { stdout, stderr, code: stderr ? 1 : 0 };
  },
};

function pad(value: string | number, width: number): string {
  return String(value).padStart(width);
}

export const stat: Command = {
  name: "stat",
  usage: "stat [--] file ...",
  description: "Display file or file system status.",
  run(ctx, args) {
    const files = args.filter((arg) => arg !== "--");
    if (files.length === 0) return fail("stat: missing operand");
    let stdout = "";
    let stderr = "";
    for (const name of files) {
      try {
        const resolved = ctx.vfs.resolve(name, ctx.identity, ctx.shell.cwd, ctx.shell.home, {
          followFinal: false,
        });
        const node = resolved.node;
        const uid = ctx.users.uidFor(node.owner);
        const gid = ctx.users.gidFor(node.group);
        const size = node.type === "file" ? fileSize(node) : 4096;
        const type =
          node.type === "dir" ? "directory" : node.type === "symlink" ? "symbolic link" : "regular file";
        stdout += `  File: ${resolved.path}\n`;
        stdout += `  Size: ${pad(size, 8)}\tBlocks: ${pad(Math.ceil(size / 512), 8)}  IO Block: 4096   ${type}\n`;
        stdout += `Device: 0,48\tInode: ${10000 + size}\tLinks: 1\n`;
        if (node.type === "symlink") {
          stdout += `  Link: ${node.target}\n`;
        }
        stdout += `Access: (0${node.mode.toString(8).padStart(3, "0")}/${nodeTypeChar(node)}${modeToString(node.mode)})  Uid: (${pad(uid, 5)}/${pad(node.owner, 8)})   Gid: (${pad(gid, 5)}/${pad(node.group, 8)})\n`;
        const date = new Date(node.mtime ?? Date.UTC(2026, 11, 7, 22, 14, 0)).toISOString();
        stdout += `Access: ${date}\nModify: ${date}\nChange: ${date}\n Birth: ${date}\n`;
      } catch (error) {
        stderr += fsFail("stat", name, error).stderr;
      }
    }
    return { stdout, stderr, code: stderr ? 1 : 0 };
  },
};

export const sort: Command = {
  name: "sort",
  usage: "sort [-u] [-r] [-n] [file ...]",
  description: "Sort lines of text.",
  run(ctx, args) {
    let unique = false;
    let reverse = false;
    let numeric = false;
    const files: string[] = [];
    for (const arg of args) {
      if (arg === "-u") unique = true;
      else if (arg === "-r") reverse = true;
      else if (arg === "-n") numeric = true;
      else if (arg.startsWith("-") && arg.length > 1 && arg !== "--") {
        return simpleError(`sort: invalid option -- '${arg.slice(1)}'`);
      } else if (arg !== "--") files.push(arg);
    }
    let text = "";
    let stderr = "";
    if (files.length === 0) text = ctx.stdin;
    else {
      for (const name of files) {
        try {
          const read = ctx.vfs.readFile(name, ctx.identity, ctx.shell.cwd, ctx.shell.home);
          ctx.emit({ type: "file-read", path: read.path });
          text += read.node.content;
        } catch (error) {
          stderr += fsFail("sort", name, error).stderr;
        }
      }
    }
    const lines = text.split("\n");
    if (lines[lines.length - 1] === "") lines.pop();
    lines.sort((a, b) => {
      if (numeric) {
        const diff = Number(a) - Number(b);
        return Number.isNaN(diff) ? a.localeCompare(b) : diff;
      }
      return a.localeCompare(b);
    });
    if (reverse) lines.reverse();
    let result = lines.map((line) => line + "\n").join("");
    if (unique) {
      const seen = new Set<string>();
      result = lines
        .filter((line) => {
          if (seen.has(line)) return false;
          seen.add(line);
          return true;
        })
        .map((line) => line + "\n")
        .join("");
    }
    return { stdout: result, stderr, code: stderr ? 1 : 0 };
  },
};

export const uniq: Command = {
  name: "uniq",
  usage: "uniq [-u] [-d] [-c] [file]",
  description: "Report or filter adjacent repeated lines.",
  run(ctx, args) {
    let onlyUnique = false;
    let onlyDuplicates = false;
    let counts = false;
    const files: string[] = [];
    for (const arg of args) {
      if (arg === "-u") onlyUnique = true;
      else if (arg === "-d") onlyDuplicates = true;
      else if (arg === "-c") counts = true;
      else if (arg.startsWith("-") && arg.length > 1) return simpleError(`uniq: invalid option -- '${arg.slice(1)}'`);
      else files.push(arg);
    }
    let text: string;
    let stderr = "";
    if (files.length === 0) text = ctx.stdin;
    else {
      text = "";
      for (const name of files) {
        try {
          const read = ctx.vfs.readFile(name, ctx.identity, ctx.shell.cwd, ctx.shell.home);
          ctx.emit({ type: "file-read", path: read.path });
          text += read.node.content;
        } catch (error) {
          stderr += fsFail("uniq", name, error).stderr;
        }
      }
    }
    const lines = text.split("\n");
    if (lines[lines.length - 1] === "") lines.pop();
    const groups: { line: string; count: number }[] = [];
    for (const line of lines) {
      const last = groups[groups.length - 1];
      if (last && last.line === line) last.count++;
      else groups.push({ line, count: 1 });
    }
    let stdout = "";
    for (const group of groups) {
      if (onlyUnique && group.count !== 1) continue;
      if (onlyDuplicates && group.count < 2) continue;
      stdout += counts ? `${String(group.count).padStart(7)} ${group.line}\n` : `${group.line}\n`;
    }
    return { stdout, stderr, code: stderr ? 1 : 0 };
  },
};

function parseFieldList(spec: string): (index: number) => boolean {
  const selected = new Set<number>();
  for (const part of spec.split(",")) {
    if (/^\d+$/.test(part)) selected.add(Number(part));
    else if (/^\d+-\d+$/.test(part)) {
      const [start, end] = part.split("-").map(Number);
      for (let i = start; i <= end; i++) selected.add(i);
    } else if (/^\d+-$/.test(part)) {
      const start = Number(part.slice(0, -1));
      selected.add(start);
      for (let i = start; i < start + 1000; i++) selected.add(i);
    }
  }
  return (index) => selected.has(index + 1);
}

export const cut: Command = {
  name: "cut",
  usage: "cut -d delimiter -f fields [file ...]",
  description: "Remove sections from each line of a file.",
  run(ctx, args) {
    let delimiter = "\t";
    let fields = "1";
    const files: string[] = [];
    for (let i = 0; i < args.length; i++) {
      const arg = args[i];
      if (arg === "-d") delimiter = args[++i] ?? "\t";
      else if (arg.startsWith("-d")) delimiter = arg.slice(2);
      else if (arg === "-f") fields = args[++i] ?? "1";
      else if (arg.startsWith("-f")) fields = arg.slice(2);
      else files.push(arg);
    }
    const selected = parseFieldList(fields);
    const highlight = delimiter.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    let text: string;
    let stderr = "";
    if (files.length === 0) text = ctx.stdin;
    else {
      text = "";
      for (const name of files) {
        try {
          const read = ctx.vfs.readFile(name, ctx.identity, ctx.shell.cwd, ctx.shell.home);
          ctx.emit({ type: "file-read", path: read.path });
          text += read.node.content;
        } catch (error) {
          stderr += fsFail("cut", name, error).stderr;
        }
      }
    }
    const lines = text.split("\n");
    if (lines[lines.length - 1] === "") lines.pop();
    const splitter = new RegExp(delimiter === " " ? " " : highlight);
    let stdout = "";
    for (const line of lines) {
      const parts = line.split(splitter);
      const picked = parts.filter((_, index) => selected(index));
      stdout += (picked.length ? picked.join(delimiter) : line) + "\n";
    }
    return { stdout, stderr, code: stderr ? 1 : 0 };
  },
};

interface SedExpression {
  pattern: RegExp;
  replacement: string;
}

function parseSedExpression(expr: string): SedExpression | null {
  if (!expr.startsWith("s")) return null;
  const delimiter = expr[1];
  if (!delimiter) return null;
  const parts: string[] = [];
  let current = "";
  for (let i = 2; i < expr.length; i++) {
    const ch = expr[i];
    if (ch === "\\" && i + 1 < expr.length) {
      current += ch + expr[i + 1];
      i++;
      continue;
    }
    if (ch === delimiter) {
      parts.push(current);
      current = "";
      continue;
    }
    current += ch;
  }
  parts.push(current);
  if (parts.length < 2) return null;
  const [patternText, replacementText, flags = ""] = parts;
  let jsReplacement = replacementText
    .replace(/(^|[^\\])&/g, "$1$&")
    .replace(/\\(\d)/g, "$$$1")
    .replace(/\\\//g, "/");
  jsReplacement = jsReplacement.replace(/\$&/g, "$&");
  try {
    return {
      pattern: new RegExp(patternText, flags.includes("g") ? "g" : ""),
      replacement: jsReplacement,
    };
  } catch {
    return null;
  }
}

export const sed: Command = {
  name: "sed",
  usage: "sed [-i] 's/pattern/replacement/[g]' [file ...]",
  description: "Stream editor for filtering and transforming text.",
  run(ctx, args) {
    let inPlace = false;
    const operands: string[] = [];
    for (const arg of args) {
      if (arg === "-i" || arg.startsWith("-i.")) inPlace = true;
      else if (arg === "-n" || arg === "-E" || arg === "-r") {
        /* accepted but minimal */
      } else if (arg.startsWith("-") && operands.length === 0) {
        return simpleError(`sed: invalid option -- '${arg.slice(1)}'`);
      } else operands.push(arg);
    }
    if (operands.length === 0) return fail("sed: no expression given");
    const expression = parseSedExpression(operands[0]);
    if (!expression) return fail("sed: expression not supported (use s/pattern/replacement/[g])");
    const files = operands.slice(1);
    if (files.length === 0) {
      return ok(ctx.stdin.replace(expression.pattern, expression.replacement));
    }
    let stdout = "";
    let stderr = "";
    let code = 0;
    for (const name of files) {
      try {
        const read = ctx.vfs.readFile(name, ctx.identity, ctx.shell.cwd, ctx.shell.home);
        ctx.emit({ type: "file-read", path: read.path });
        if (inPlace) {
          if (read.node.owner !== ctx.identity.name && ctx.identity.name !== "root") {
            throw new VirtualFsError("EACCES", read.path);
          }
          read.node.content = read.node.content.replace(expression.pattern, expression.replacement);
          read.node.size = undefined;
          read.node.mtime = Date.now();
          ctx.emit({ type: "file-modified", path: read.path });
        } else {
          stdout += read.node.content.replace(expression.pattern, expression.replacement);
        }
      } catch (error) {
        stderr += fsFail("sed", name, error).stderr;
        code = 1;
      }
    }
    return { stdout, stderr, code };
  },
};

export const xxd: Command = {
  name: "xxd",
  usage: "xxd [file]",
  description: "Make a hexdump of a file.",
  run(ctx, args) {
    let text: string;
    if (args.length === 0) text = ctx.stdin;
    else {
      try {
        const read = ctx.vfs.readFile(args[0], ctx.identity, ctx.shell.cwd, ctx.shell.home);
        ctx.emit({ type: "file-read", path: read.path });
        text = read.node.content;
      } catch (error) {
        return fsFail("xxd", args[0], error);
      }
    }
    const bytes = new TextEncoder().encode(text);
    let out = "";
    for (let offset = 0; offset < bytes.length; offset += 16) {
      const chunk = [...bytes.slice(offset, offset + 16)];
      const hex = chunk
        .map((byte, index) => (index === 8 ? " " : "") + byte.toString(16).padStart(2, "0"))
        .join(" ")
        .padEnd(49);
      const ascii = chunk.map((byte) => (byte >= 32 && byte < 127 ? String.fromCharCode(byte) : ".")).join("");
      out += `${offset.toString(16).padStart(8, "0")}: ${hex}  ${ascii}\n`;
    }
    return ok(out);
  },
};
