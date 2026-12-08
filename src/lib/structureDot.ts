import type {
	AvlSnapshot,
	AvlTree,
	Buckets,
	HeapSnapshot,
	ListSnapshot,
} from "#lib/verbose.ts";

export function listToDot({ nodes, edges }: ListSnapshot): string {
	const declarations = nodes.map((id) => `${id};`);
	const arcs = edges.map(([from, to]) => `${from} -> ${to};`);
	return [...declarations, ...arcs].join("\n");
}

export function bucketsToDot({ buckets }: { buckets: Buckets }): string {
	if (buckets.length === 0) return "";

	const columns = Math.ceil(Math.sqrt(buckets.length));
	const lines = buckets.map((bucket, i) => {
		const keys = (bucket ?? []).map((key) => `<TD>${key}</TD>`).join("");
		const table = `<TABLE BORDER="0" CELLBORDER="1" CELLSPACING="0" CELLPADDING="4"><TR><TD><B>${i}</B></TD>${keys}</TR></TABLE>`;
		return `b${i} [shape=plain, label=<${table}>];`;
	});

	const rows: number[][] = [];
	for (let i = 0; i < buckets.length; i += columns) {
		const row: number[] = [];
		for (let j = i; j < Math.min(i + columns, buckets.length); j++) {
			row.push(j);
		}
		rows.push(row);
	}

	for (const row of rows) {
		lines.push(`{rank=same; ${row.map((i) => `b${i};`).join(" ")}}`);
		for (let k = 0; k + 1 < row.length; k++) {
			lines.push(`b${row[k]} -> b${row[k + 1]} [style=invis];`);
		}
	}
	for (let r = 0; r + 1 < rows.length; r++) {
		lines.push(`b${rows[r][0]} -> b${rows[r + 1][0]} [style=invis];`);
	}

	return lines.join("\n");
}

/** El heap llega como arreglo; sus hijos están en 2i+1 y 2i+2. */
export function heapToDot({ ids }: HeapSnapshot): string {
	const nodes = ids.map((id) => `h${id} [label="${id}"];`);
	const edges = ids.flatMap((id, i) =>
		[2 * i + 1, 2 * i + 2]
			.filter((child) => child < ids.length)
			.map((child) => `h${id} -> h${ids[child]};`),
	);
	return [...nodes, ...edges].join("\n");
}

/**
 * Cuando un nodo solo tiene un hijo, se agrega un hijo invisible en el otro
 * lado para que Graphviz respete si es izquierdo o derecho.
 */
export function avlToDot({ root }: AvlSnapshot): string {
	if (root === null) return "";

	const lines: string[] = [];

	const walk = (tree: AvlTree): string => {
		const { courseId, index } = tree.node;
		const name = `n${courseId}`;
		lines.push(`${name} [label="ID ${courseId}\\nposición ${index}"];`);

		if (tree.left || tree.right) {
			const sides = [
				["l", tree.left],
				["r", tree.right],
			] as const;
			for (const [side, child] of sides) {
				if (child) {
					lines.push(`${name} -> ${walk(child)};`);
				} else {
					const ghost = `g${courseId}${side}`;
					lines.push(
						`${ghost} [style=invis, label="", width=0];`,
						`${name} -> ${ghost} [style=invis];`,
					);
				}
			}
		}
		return name;
	};

	walk(root);
	return lines.join("\n");
}
