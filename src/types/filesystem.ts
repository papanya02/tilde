export type NodeType = "dir" | "file" | "symlink";

export interface TarEntry {
  name: string;
  directory?: boolean;
  content?: string;
  archive?: ArchiveData;
  mode?: number;
}

export type ArchiveData =
  | { kind: "gzip"; inner?: ArchiveData; originalName?: string }
  | { kind: "tar"; entries: TarEntry[] };

export interface NodeMeta {
  owner: string;
  group: string;
  mode: number;
  mtime: number;
}

export interface VDirNode extends NodeMeta {
  type: "dir";
  name: string;
  children: Record<string, VNode>;
}

export interface VFileNode extends NodeMeta {
  type: "file";
  name: string;
  content: string;
  archive?: ArchiveData;
  /** Display size override for simulated binary/archive files. */
  size?: number;
}

export interface VLinkNode extends NodeMeta {
  type: "symlink";
  name: string;
  target: string;
}

export type VNode = VDirNode | VFileNode | VLinkNode;

export type SerializedFs = VDirNode;

export type FsErrorCode =
  | "ENOENT"
  | "EACCES"
  | "ENOTDIR"
  | "EISDIR"
  | "EEXIST"
  | "ENOTEMPTY"
  | "ELOOP";
