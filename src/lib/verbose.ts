/**
 * Funciones y tipos para lidiar con la serialización de estructuras en las salidas
 * del CLI
 */

/** `nodes` incluye los cursos pendientes sin aristas, que no aparecen en `edges`. */
export type ListSnapshot = {
	kind: "list";
	nodes: number[];
	edges: [number, number][];
};
/** `credits` es `null` para el heap sin etiqueta, y la cantidad de créditos en el de algoritmo 4. */
export type HeapSnapshot = {
	kind: "heap";
	credits: number | null;
	ids: number[];
};

export type AvlNode = { courseId: number; index: number };
export type AvlTree = {
	node: AvlNode;
	left: AvlTree | null;
	right: AvlTree | null;
};
export type AvlSnapshot = { kind: "avl"; root: AvlTree | null };

/** `null` es un bucket que nunca se creó; `[]` uno que existe pero está vacío. */
export type Buckets = (number[] | null)[];
export type HashMapSnapshot = { kind: "hashmap"; buckets: Buckets };
export type HashSetSnapshot = { kind: "hashset"; buckets: Buckets };

export type Snapshot =
	| ListSnapshot
	| HeapSnapshot
	| AvlSnapshot
	| HashMapSnapshot
	| HashSetSnapshot;

export type VerboseOutput = { snapshots: Snapshot[]; semesters: number[][] };

export type Structures = {
	[K in Exclude<Snapshot["kind"], "heap">]?: Extract<Snapshot, { kind: K }>;
} & { heaps: HeapSnapshot[] };

/** Cada heap por cantidad de créditos es una estructura distinta. */
function structureKey(snapshot: Snapshot): string {
	return snapshot.kind === "heap" ? `heap:${snapshot.credits}` : snapshot.kind;
}

/**
 * Descarta los snapshots que no cambian su estructura respecto al anterior de la
 * misma estructura. Solo se comparan contra la misma estructura porque los heaps y el
 * AVL se intercalan, y una estructura que vuelve a un estado anterior sí es un paso.
 */
export function withoutRepeats(snapshots: Snapshot[]): Snapshot[] {
	const latest = new Map<string, string>();
	return snapshots.filter((snapshot) => {
		const key = structureKey(snapshot);
		const serialized = JSON.stringify(snapshot);
		if (latest.get(key) === serialized) return false;
		latest.set(key, serialized);
		return true;
	});
}

/** El estado más reciente de cada estructura hasta el paso dado, inclusive. */
export function structuresAt(snapshots: Snapshot[], step: number): Structures {
	const structures: Structures = { heaps: [] };
	const heaps = new Map<string, HeapSnapshot>();
	for (const snapshot of snapshots.slice(0, step + 1)) {
		if (snapshot.kind === "heap") {
			heaps.set(structureKey(snapshot), snapshot);
		} else {
			Object.assign(structures, { [snapshot.kind]: snapshot });
		}
	}
	structures.heaps = [...heaps.values()].sort(
		(a, b) => (a.credits ?? -1) - (b.credits ?? -1),
	);
	return structures;
}

const BUCKET_LINE = /^(null|(-?\d+ )*)$/;

const HEAP_HEADER = /^Estado del Heap(?: (\d+))?:$/;

function readBuckets(
	lines: string[],
	start: number,
): { buckets: Buckets; end: number } {
	const buckets: Buckets = [];
	let end = start;
	while (end < lines.length && BUCKET_LINE.test(lines[end])) {
		const line = lines[end++];
		buckets.push(line === "null" ? null : tokens(line).map(Number));
	}
	return { buckets, end };
}

export function parseVerbose(text: string): VerboseOutput {
	const lines = text.split(/\r?\n/);
	const snapshots: Snapshot[] = [];
	let semesters: number[][] = [];

	for (let i = 0; i < lines.length; i++) {
		const heapHeader = HEAP_HEADER.exec(lines[i]);
		if (heapHeader) {
			const credits =
				heapHeader[1] === undefined ? null : Number(heapHeader[1]);
			snapshots.push(parseHeap(lines[++i], credits));
			continue;
		}
		switch (lines[i]) {
			case "Estado del plan (lista):":
			case "Estado del plan (hash):":
				snapshots.push(parseList(lines[++i], lines[++i]));
				break;
			case "Estado del Heap (hash):":
				snapshots.push(parseHeap(lines[++i]));
				break;
			case "Estado del AVL:":
				snapshots.push(parseAvl(lines[++i]));
				break;
			case "Estado del HashMap:": {
				const { buckets, end } = readBuckets(lines, i + 1);
				snapshots.push({ kind: "hashmap", buckets });
				i = end - 1;
				break;
			}
			case "Estado del HashSet:": {
				const { buckets, end } = readBuckets(lines, i + 1);
				snapshots.push({ kind: "hashset", buckets });
				i = end - 1;
				break;
			}
			case "":
				break;
			default:
				semesters = lines[i]
					.split("|")
					.map((semester) => tokens(semester).map(Number));
		}
	}

	return { snapshots, semesters };
}

function tokens(payload: string): string[] {
	return payload.split(" ").filter((token) => token !== "");
}

function parseList(edgesPayload: string, nodesPayload: string): ListSnapshot {
	const ids = tokens(edgesPayload).map(Number);
	const edges: [number, number][] = [];
	for (let i = 0; i < ids.length; i += 2) {
		edges.push([ids[i], ids[i + 1]]);
	}
	const nodes = tokens(nodesPayload).map(Number);
	return { kind: "list", nodes, edges };
}

function parseHeap(
	payload: string,
	credits: number | null = null,
): HeapSnapshot {
	return { kind: "heap", credits, ids: tokens(payload).map(Number) };
}

function parseAvl(payload: string): AvlSnapshot {
	const parts = tokens(payload);
	let pos = 0;

	const build = (): AvlTree | null => {
		const part = parts[pos++];
		if (part === "-") return null;
		const [courseId, index] = part.split(",").map(Number);
		return { node: { courseId, index }, left: build(), right: build() };
	};

	return { kind: "avl", root: build() };
}
