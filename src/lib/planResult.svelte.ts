import type { PlannedCourse } from "#lib/courseDraft.ts";
import type { PlanRequest } from "#lib/planner.ts";

export type PlanResult = {
	semesters: PlannedCourse[][];
	request: PlanRequest;
};

let result = $state.raw<PlanResult | null>(null);

export function setPlanResult(plan: PlanResult) {
	result = plan;
}

export function getPlanResult(): PlanResult | null {
	return result;
}
