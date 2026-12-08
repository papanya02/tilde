import type { Objective, ObjectiveType, Evidence } from "../contracts";
import type { RuntimeSnapshot } from "../contracts/runtime";

export interface ObjectiveValidationContext { snapshot: Readonly<RuntimeSnapshot>; evidence: readonly Evidence[]; timeline: readonly { id: string; at: number; label: string; detail: string }[]; report?: Record<string, string>; answers?: Record<string, string>; }
export interface ValidationResult { passed: boolean; message: string; evidenceIds?: string[]; }
export interface ObjectiveValidator { type: ObjectiveType; validate(objective: Objective, context: ObjectiveValidationContext): ValidationResult; }
export class ObjectiveRegistry {
  private validators = new Map<ObjectiveType, ObjectiveValidator>();
  register(validator: ObjectiveValidator): void { this.validators.set(validator.type, validator); }
  validate(objective: Objective, context: ObjectiveValidationContext): ValidationResult { const validator = this.validators.get(objective.type); if (!validator) return { passed: false, message: `Unsupported objective type: ${objective.type}` }; return validator.validate(objective, context); }
}
