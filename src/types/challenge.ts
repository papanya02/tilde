export type Difficulty = "beginner" | "intermediate" | "advanced";

export type ValidationRule =
  | { kind: "file-read"; path: string; label: string }
  | { kind: "command"; name: string; contains?: string[]; label: string }
  | { kind: "secret"; label: string }
  | { kind: "http"; method: string; path: string; label: string }
  | { kind: "service-active"; service: string; label: string }
  | { kind: "file-contains"; path: string; text: string; label: string }
  | { kind: "git-show"; commit?: string; label: string }
  | { kind: "any"; rules: ValidationRule[]; label: string };

export interface Challenge {
  id: string;
  level: number;
  account: string;
  title: string;
  difficulty: Difficulty;
  description: string;
  story: string;
  objectives: string[];
  hints: [string, string, string];
  nextAccount?: string;
  validation: ValidationRule[];
}
