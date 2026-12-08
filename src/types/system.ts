export interface ProcessInfo {
  pid: number;
  ppid: number;
  user: string;
  command: string;
  args: string;
  cpu: number;
  mem: number;
  vsz: number;
  rss: number;
  tty: string;
  stat: string;
  start: string;
  time: string;
}

export interface ServiceLog {
  timestamp: string;
  message: string;
}

export interface ServiceState {
  name: string;
  description: string;
  status: "active" | "inactive" | "failed";
  enabled: boolean;
  configPath?: string;
  outputPath?: string;
  secretKey?: string;
  keyFile?: string;
  mainPid?: number;
  since: string;
  logs: ServiceLog[];
}

export interface CronEntry {
  schedule: string;
  user: string;
  command: string;
  source: string;
}

export interface NetworkAddress {
  address: string;
  prefix: number;
}

export interface NetworkInterface {
  name: string;
  state: "UP" | "DOWN";
  mac: string;
  mtu: number;
  addresses: NetworkAddress[];
}

export interface RouteEntry {
  destination: string;
  gateway?: string;
  dev: string;
  metric?: number;
}

export interface Listener {
  protocol: "tcp" | "udp";
  address: string;
  port: number;
  process: string;
  pid: number;
  user: string;
}

export interface HttpRoute {
  path: string;
  body: string;
  contentType?: string;
  secretKey?: string;
  status?: number;
}

export interface HttpService {
  host: string;
  port: number;
  name: string;
  routes: HttpRoute[];
}

export interface DnsRecord {
  name: string;
  address: string;
}

export interface NetworkState {
  hostname: string;
  interfaces: NetworkInterface[];
  routes: RouteEntry[];
  dnsServers: string[];
  dnsRecords: DnsRecord[];
  listeners: Listener[];
  httpServices: HttpService[];
}

export interface GitChange {
  path: string;
  before?: string;
  after?: string;
}

export interface GitCommit {
  sha: string;
  author: string;
  email: string;
  date: string;
  message: string;
  snapshot: Record<string, string>;
  changes: GitChange[];
}

export interface GitRepo {
  path: string;
  branch: string;
  commits: GitCommit[];
}

export interface VirtualSystem {
  processes: ProcessInfo[];
  services: Record<string, ServiceState>;
  cron: CronEntry[];
  network: NetworkState;
  gitRepos: GitRepo[];
}
