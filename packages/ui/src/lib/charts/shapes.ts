// ─── The data of a canvas chart as plain rows: its text alternative ──────────────────────────────────
// Pure, no echarts and no theme: the table a screen reader gets is derived from the same data as the
// picture, so the two cannot disagree.
import type { Candle, SankeyLink, TreemapNode } from "./types.js";

const percent = (part: number, whole: number) => (whole > 0 ? Math.round((part / whole) * 100) : 0);

/** Each stage with its share of the first stage, as a whole percent. */
export function funnelRows(data: { name: string; value: number }[]) {
	const top = data[0]?.value ?? 0;
	return data.map((d) => ({ name: d.name, value: d.value, share: percent(d.value, top) }));
}

function leaves(nodes: TreemapNode[], trail: string[]): { path: string; value: number }[] {
	return nodes.flatMap((n) =>
		n.children?.length
			? leaves(n.children, [...trail, n.name])
			: [{ path: [...trail, n.name].join(" / "), value: Math.max(0, n.value ?? 0) }]
	);
}

/** Every leaf of the tree with its `Parent / child` path and its share of the whole. */
export function treemapLeaves(nodes: TreemapNode[]) {
	const all = leaves(nodes, []);
	const total = all.reduce((sum, l) => sum + l.value, 0);
	return all.map((l) => ({ ...l, share: percent(l.value, total) }));
}

/** The node names of a flow, in order of first appearance (source before target within a link). */
export function sankeyNodes(links: SankeyLink[]): string[] {
	return [...new Set(links.flatMap((l) => [l.source, l.target]))];
}

/** Close minus open per period; a period that closes level with its open counts as up. */
export function candleRows(candles: Candle[]) {
	return candles.map((c) => ({ label: c.label, change: c.close - c.open, up: c.close >= c.open }));
}
