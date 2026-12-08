import type { CourseDraft } from "#lib/courseDraft.ts";

export type Algorithm = "list" | "heap" | "hashHeap" | "hash" | "creditHeap";

export const editor = $state({
	courses: [] as CourseDraft[],
	maxCredits: "20",
	algorithm: "list" as Algorithm,
});
