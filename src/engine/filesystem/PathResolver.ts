/** Normalize a path against a current directory and user home. */
export function resolvePath(input: string, cwd: string, home: string): string {
  let raw = input ?? "";
  if (raw === "" ) raw = ".";
  if (raw === "~") raw = home;
  else if (raw.startsWith("~/")) raw = home + raw.slice(1);
  if (!raw.startsWith("/")) raw = `${cwd}/${raw}`;
  return normalizePath(raw);
}

export function normalizePath(path: string): string {
  const absolute = path.startsWith("/");
  const parts = path.split("/");
  const out: string[] = [];
  for (const part of parts) {
    if (part === "" || part === ".") continue;
    if (part === "..") {
      if (out.length > 0) out.pop();
      continue;
    }
    out.push(part);
  }
  const joined = out.join("/");
  if (absolute) return "/" + joined;
  return joined || ".";
}

export function joinPath(base: string, name: string): string {
  if (base === "/") return "/" + name;
  return `${base}/${name}`;
}

export function parentPath(path: string): string {
  if (path === "/" || path === "") return "/";
  const idx = path.lastIndexOf("/");
  if (idx <= 0) return "/";
  return path.slice(0, idx);
}

export function baseName(path: string): string {
  if (path === "/") return "/";
  const idx = path.lastIndexOf("/");
  return idx === -1 ? path : path.slice(idx + 1);
}

export function homeDisplay(path: string, home: string): string {
  if (path === home) return "~";
  if (path.startsWith(home + "/")) return "~" + path.slice(home.length);
  return path;
}
