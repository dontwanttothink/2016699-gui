import { invoke } from "@tauri-apps/api/core";
import { message } from "@tauri-apps/plugin-dialog";
import type { Algorithm } from "#lib/editor.svelte.ts";

export type PlanRequest = {
	input: string;
	algorithm: Algorithm;
	maxCredits: number;
};

type PlannerError = { kind: "impossible" | "failed"; message: string };

export function runPlanner(request: PlanRequest, verbose: boolean) {
	return invoke<string>("run_planner", { ...request, verbose });
}

export async function showPlannerError(error: unknown) {
	const { kind, message: text } = error as PlannerError;
	await message(text || "Revise las materias.", {
		title: kind === "impossible" ? "No es posible planear" : "Error al planear",
		kind: "error",
	});
}
