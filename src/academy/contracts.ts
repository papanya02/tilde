export type AcademyDomain =
  | "linux"
  | "web"
  | "network"
  | "forensics"
  | "incident-response"
  | "system-administration"
  | "reverse-engineering";

export type AcademyDifficulty = "beginner" | "intermediate" | "advanced" | "expert";
export type MissionEnvironment = "browser-simulation" | "local-container";
export type ObjectiveType =
  | "command-observed" | "answer" | "file-state" | "permission-state"
  | "service-state" | "network-state" | "http-observation" | "evidence-collected"
  | "timeline-entry" | "report-submitted";
export type ObjectiveStatus = "pending" | "completed" | "failed";

export interface Objective {
  id: string;
  type: ObjectiveType;
  description: string;
  config: Record<string, string | number | boolean | string[]>;
  required?: boolean;
}

export interface Evidence {
  id: string;
  missionId: string;
  kind: string;
  source: string;
  observedAt: number;
  summary: string;
  details: Record<string, string | number | boolean | string[]>;
  verified: boolean;
}

export interface Runtime {
  missionId: string;
  environment: MissionEnvironment;
  status: "ready" | "running" | "stopped" | "completed";
  commandHistory: string[];
  objectiveStatus: Record<string, ObjectiveStatus>;
  evidence: Evidence[];
  timeline: { id: string; at: number; label: string; detail: string }[];
  reports?: Record<string, string>;
}

export interface Mission {
  id: string;
  packId: string;
  title: string;
  briefing: string;
  difficulty: AcademyDifficulty;
  estimatedMinutes: number;
  tags: string[];
  prerequisites: string[];
  environment: MissionEnvironment;
  scenarioId: string;
  objectives: Objective[];
  hints: string[];
  completionPolicy: "all-required" | "any";
  debrief: { whatHappened: string; whyItMatters: string; detection: string; remediation: string };
}

export interface MissionPack {
  id: string;
  title: string;
  summary: string;
  description: string;
  domain: AcademyDomain;
  difficulty: AcademyDifficulty;
  estimatedMinutes: number;
  learningOutcomes: string[];
  missionIds: string[];
  version: string;
  contentVersion: string;
}

export interface Campaign {
  id: string;
  title: string;
  summary: string;
  packIds: string[];
}

export const DOMAINS: { id: AcademyDomain; label: string; description: string }[] = [
  { id: "linux", label: "Linux & Command Line", description: "Shell fluency, permissions and host investigation." },
  { id: "web", label: "Web Security", description: "Application and API security fundamentals." },
  { id: "network", label: "Network Security", description: "Traffic, services and defensive visibility." },
  { id: "forensics", label: "Digital Forensics", description: "Artifacts, filesystems and timelines." },
  { id: "incident-response", label: "Incident Response", description: "Triage, evidence and containment." },
  { id: "system-administration", label: "System Administration", description: "Reliable, observable infrastructure." },
  { id: "reverse-engineering", label: "Reverse Engineering", description: "Understand programs without source." },
];
