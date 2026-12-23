// What `SimpleTable` (Table.svelte) measures and writes on its `<table>` in the browser: attachments, each
// returning its cleanup. Body rows are `tbody tr` minus group heads (`TableGroupRow`), which are not data rows.
const BODY_ROWS = "tbody:not(.ca-table-empty-body) tr:not(.ca-table-group), tfoot tr";

/**
 * Pinned columns: column N sits at the summed width of the N-1 before it. Widths change with content, so they
 * are measured and written as `--ca-pin-N` (a dynamic custom property).
 */
export function pinOffsets(table: HTMLTableElement, count: number) {
	const n = Math.max(0, Math.floor(count));
	if (n === 0) return;
	const first = () => table.querySelector(`thead tr:last-child, ${BODY_ROWS}`)?.children;
	const measure = () => {
		const cells = first();
		if (!cells) return;
		let left = 0;
		for (let i = 0; i < n && i < cells.length; i++) {
			table.style.setProperty(`--ca-pin-${i + 1}`, `${left}px`);
			left += cells[i].getBoundingClientRect().width;
		}
	};
	const ro = new ResizeObserver(measure);
	const watch = () => {
		ro.disconnect();
		for (const c of first() ?? []) ro.observe(c);
	};
	const mo = new MutationObserver(() => {
		watch();
		measure();
	});
	mo.observe(table, { childList: true, subtree: true });
	watch();
	measure();
	return () => {
		ro.disconnect();
		mo.disconnect();
		for (let i = 1; i <= n; i++) table.style.removeProperty(`--ca-pin-${i}`);
	};
}

/** The cell draws more than one piece side by side (text and `<code>`, two elements): in a grid each would be an item. */
function isFlow(cell: Element): boolean {
	const pieces = [...cell.childNodes].filter((n) => {
		if (n.nodeType === Node.TEXT_NODE) return !!n.textContent?.trim();
		if (!(n instanceof HTMLElement)) return n.nodeType === Node.ELEMENT_NODE;
		const cs = getComputedStyle(n);
		return cs.display !== "none" && cs.position !== "absolute" && cs.position !== "fixed";
	});
	return pieces.length > 1;
}

/**
 * Cards mode: caption every cell with its column header unless the author set one. Re-runs when rows change
 * (sorting, paging, filtering), so new rows are captioned too. A header nobody sees (only `.ca-sr-only` text)
 * names an actions column: no visible caption. A cell of several pieces is marked `flow` (#2252).
 */
export function headerLabels(table: HTMLTableElement) {
	const label = () => {
		const ths = [...table.querySelectorAll("thead tr:last-child th")];
		const heads = ths.map((th) => th.textContent?.trim() ?? "");
		const hidden = ths.map(
			(th, i) =>
				!!heads[i] &&
				(th.classList.contains("ca-sr-only") ||
					th.querySelector(".ca-sr-only")?.textContent?.trim() === heads[i])
		);
		for (const row of table.querySelectorAll(BODY_ROWS)) {
			let next = 0;
			for (const cell of row.children) {
				if (!(cell instanceof HTMLTableCellElement)) continue;
				const i = next;
				next += cell.colSpan;
				if (hidden[i]) {
					if (i > 0 && !cell.hasAttribute("data-cell")) cell.dataset.cell = "actions";
				} else if (!cell.hasAttribute("data-label") && heads[i]) cell.dataset.label = heads[i];
				if (!cell.hasAttribute("data-cell") && isFlow(cell)) cell.dataset.cell = "flow";
			}
		}
	};
	label();
	const mo = new MutationObserver(label);
	mo.observe(table, { childList: true, subtree: true });
	return () => mo.disconnect();
}

/** The sticky header's height as `--ca-table-head-block`: a group head sticks right under it (#1821). */
export function headHeight(table: HTMLTableElement) {
	const head = table.tHead;
	if (!head) return;
	const ro = new ResizeObserver(() =>
		table.style.setProperty("--ca-table-head-block", `${head.offsetHeight}px`)
	);
	ro.observe(head);
	return () => {
		ro.disconnect();
		table.style.removeProperty("--ca-table-head-block");
	};
}

/** The `empty` cell spans the columns of the header. */
export function spanHead(cell: HTMLTableCellElement) {
	const heads = cell.closest("table")?.querySelector("thead tr:last-child")?.children.length;
	cell.colSpan = heads || 1;
}
