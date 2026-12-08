<script lang="ts">
import {
	CircleAlert,
	ExternalLink,
	File,
	GraduationCap,
	Plus,
} from "@lucide/svelte";
import { invoke } from "@tauri-apps/api/core";
import { message } from "@tauri-apps/plugin-dialog";
import { tick } from "svelte";
import EditableCourse from "#components/EditableCourse.svelte";
import Graphviz from "#components/Graphviz.svelte";
import SplitPane from "#components/SplitPane.svelte";
import {
	createCourseDraft,
	creditsMessage,
	creditsProblem,
	idCounts,
	MAX_CREDITS,
	planProblems,
	semesterLimit,
	toDotBody,
	toPlannedSemesters,
	toPlannerInput,
} from "#lib/courseDraft.ts";
import { editor } from "#lib/editor.svelte.ts";
import { loadCoursesFile } from "#lib/loadCourses.ts";
import {
	type PlanRequest,
	runPlanner,
	showPlannerError,
} from "#lib/planner.ts";
import { setPlanResult } from "#lib/planResult.svelte.ts";
import { parseVerbose } from "#lib/verbose.ts";
import { goto } from "$app/navigation";

const MAX_PREVIEW_COURSES = 2000;

const courses = editor.courses;
const previewDisabled = $derived(courses.length > MAX_PREVIEW_COURSES);
const body = $derived(previewDisabled ? "" : toDotBody(courses));
let errorMsg = $state("");

let newestUid = $state<string | null>(null);
let editorEl: HTMLDivElement;
let addButton: HTMLButtonElement;

const counts = $derived(idCounts(courses));
const limit = $derived(semesterLimit(editor.maxCredits));

let maxCreditsTouched = $state(false);
const maxCreditsError = $derived.by(() => {
	if (!maxCreditsTouched) return null;
	const problem = creditsProblem(editor.maxCredits, MAX_CREDITS);
	return problem === null ? null : creditsMessage(problem, MAX_CREDITS);
});

function addCourse() {
	const course = createCourseDraft();
	courses.push(course);
	newestUid = course.uid;
}

async function plan() {
	const problems = planProblems(courses, editor.maxCredits);
	if (problems.length > 0) {
		await message(problems.join("\n"), {
			title: "Revise las materias",
			kind: "warning",
		});
		return;
	}

	const request: PlanRequest = {
		input: toPlannerInput(courses),
		algorithm: editor.algorithm,
		maxCredits: Number(editor.maxCredits),
	};

	let output: string;
	try {
		output = await runPlanner(request, false);
	} catch (error) {
		await showPlannerError(error);
		return;
	}

	const { semesters } = parseVerbose(output);
	setPlanResult({
		semesters: toPlannedSemesters(semesters, courses),
		request,
	});
	await goto("/results");
}

function openAcknowledgements(event: MouseEvent) {
	event.preventDefault();
	invoke("open_acknowledgements_window").catch(console.error);
}

function removeCourse(index: number) {
	courses.splice(index, 1);
	tick().then(() => {
		const names = editorEl.querySelectorAll<HTMLTextAreaElement>(".name");
		(names[index] ?? names[index - 1] ?? addButton).focus();
	});
}
</script>

<SplitPane>
	{#snippet left()}
		{#if body === ""}
			<div class="empty">
				<GraduationCap size={96} strokeWidth={1.25} aria-hidden="true" />
				{#if previewDisabled}
					<p>
						La vista previa está desactivada para más de {MAX_PREVIEW_COURSES}
						materias.
					</p>
				{/if}
			</div>
		{:else}
			<Graphviz {body} bind:error={errorMsg} />
		{/if}
	{/snippet}

	{#snippet right()}
		<div class="course-editor-container" bind:this={editorEl}>
			{#each courses as course, index (course.uid)}
				<EditableCourse
					bind:name={course.name}
					bind:id={course.id}
					bind:credits={course.credits}
					bind:prerequisites={course.prerequisites}
					{counts}
					semesterLimit={limit}
					focusOnMount={course.uid === newestUid}
					onremove={() => removeCourse(index)}
				/>
			{/each}
			<button type="button" bind:this={addButton} onclick={addCourse}>
				<Plus size={16} aria-hidden="true" />
				Agregar curso
			</button>
			{#if courses.length === 0}
				<p class="or">o</p>
				<button type="button" onclick={loadCoursesFile}>
					<File size={16} aria-hidden="true" />
					Cargar archivo
				</button>
			{/if}
			<div class="settings">
				<label class="setting">
					<span>Máximo de créditos por semestre</span>
					<input
						class:invalid={maxCreditsError !== null}
						type="text"
						inputmode="numeric"
						bind:value={editor.maxCredits}
						aria-invalid={maxCreditsError !== null ? "true" : undefined}
						aria-describedby={maxCreditsError !== null
							? "max-credits-message"
							: undefined}
						onblur={() => (maxCreditsTouched = true)}
					>
				</label>
				{#if maxCreditsError}
					<p class="feedback message" id="max-credits-message">
						<CircleAlert aria-hidden="true" />
						{maxCreditsError}
					</p>
				{/if}
				<label class="setting">
					<span>Algoritmo</span>
					<select bind:value={editor.algorithm}>
						<option value="list">Lista</option>
						<option value="heap">Montículo</option>
						<option value="hash">Lista con hash</option>
						<option value="hashCandidateHeap">
							Lista con hash y montículo de candidatos
						</option>
						<option value="hashHeap">Montículo con hash</option>
					</select>
				</label>
			</div>
			<button type="button" class="plan" onclick={plan}>Planear</button>
			<a
				class="acknowledgements"
				href="/acknowledgements"
				onclick={openAcknowledgements}
			>
				<ExternalLink size={14} aria-hidden="true" />
				Agradecimientos
			</a>
		</div>
	{/snippet}
</SplitPane>

<style>
.course-editor-container {
	padding: 1.5rem;
	display: flex;
	flex-direction: column;
	align-items: center;
	gap: 1.25rem;
}

.empty {
	height: 100%;
	display: flex;
	flex-direction: column;
	align-items: center;
	justify-content: center;
	gap: 1rem;
	padding: 1.5rem;
	color: var(--subtle);
}

.empty p {
	margin: 0;
	text-align: center;
}

.or {
	margin: -0.5rem 0;
	color: var(--subtle);
}

.settings {
	display: flex;
	flex-direction: column;
	gap: 0.5rem;
	width: 100%;
	max-width: 24rem;
	padding-top: 1.25rem;
	border-top: 1px solid var(--border);
	font-size: var(--font-size-sm);
}

.setting {
	display: flex;
	align-items: last baseline;
	justify-content: space-between;
	gap: 0.5rem;
}

.setting span {
	color: var(--muted);
}

.setting input {
	flex: none;
	width: 3.5em;
	text-align: right;
}

.setting select {
	min-width: 0;
	max-width: 18rem;
	font: inherit;
	color: inherit;
	background-color: var(--surface);
	border: 1px solid var(--border);
	border-radius: 0.5em;
	padding: 0.2em 0.4em;
}

.message {
	color: var(--muted);
}

.plan {
	width: 100%;
	max-width: 24rem;
	justify-content: center;
	margin-top: auto;
	padding: 0.8em 1.5em;
	font-size: var(--font-size-lg);
	font-weight: 600;
	color: #ffffff;
	background-color: var(--accent);
	border-color: var(--accent);
}

.acknowledgements {
	display: inline-flex;
	align-items: center;
	gap: 0.4em;
	font-size: var(--font-size-sm);
	font-weight: 400;
	color: var(--subtle);
	text-decoration: none;
}

.acknowledgements:hover {
	color: var(--muted);
	text-decoration: underline;
}

.plan:active {
	background-color: var(--accent);
	filter: brightness(0.9);
}
</style>
