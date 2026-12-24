interface Row {
	n: { id: string; children: { id: string }[] };
	parent?: { id: string };
	siblings: { id: string }[];
}

/**
 * What a key does on card `at`: in the list the keys of a tree (up and down walk the rows, right opens, left
 * closes), in the chart the ones the picture suggests (up to the one above, down to a report, sideways to peers).
 */
export function orgKey(
	key: string,
	at: number,
	rows: readonly Row[],
	chart: boolean,
	open: boolean
): { to?: string; open?: boolean } | undefined {
	const row = rows[at]!;
	const branch = row.n.children.length > 0;
	const child = row.n.children[0]?.id;
	if (key === "Home") return { to: rows[0]!.n.id };
	if (key === "End") return { to: rows.at(-1)!.n.id };
	if (chart) {
		const peer = row.siblings.findIndex((s) => s.id === row.n.id);
		if (key === "ArrowUp") return { to: row.parent?.id };
		if (key === "ArrowDown") return !branch ? {} : open ? { to: child } : { open: true };
		if (key === "ArrowLeft") return { to: row.siblings[peer - 1]?.id };
		if (key === "ArrowRight") return { to: row.siblings[peer + 1]?.id };
		return;
	}
	if (key === "ArrowUp") return { to: rows[at - 1]?.n.id };
	if (key === "ArrowDown") return { to: rows[at + 1]?.n.id };
	if (key === "ArrowRight") return !branch ? {} : open ? { to: child } : { open: true };
	if (key === "ArrowLeft") return branch && open ? { open: false } : { to: row.parent?.id };
}
