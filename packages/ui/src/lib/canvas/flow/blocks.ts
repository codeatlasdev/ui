import type { IconComponent } from "../../types.js";
import type { Endpoint, PortDef, Rejection } from "../core/ports.js";
import type { CanvasDoc, CanvasNode, Side } from "../core/types.js";

/** One connection point of a block. */
export interface PortSpec {
	/** `source`: edges leave from it (right side). `target`: edges enter it (left side). */
	kind: "source" | "target";
	/** What a source carries (`"flow"`, `"data"`…). */
	type?: string;
	/** What a target takes: the `type`s of the sources that may connect. No list: any. */
	accepts?: string[];
	/** Shown next to the handle and read out by assistive technology. */
	label?: string;
	/** Colours the handle and its label (`success`, `warning`, `error`). */
	tone?: PortDef["tone"];
	/** Overrides the side (default: sources right, targets left). */
	side?: Side;
	/** Most edges the port takes. Default: no limit. */
	max?: number;
}

export interface BlockSpec {
	label: string;
	/** Icon of the palette button and the list row. */
	icon?: IconComponent;
	/** One line for the palette tooltip. */
	description?: string;
	/** Ports by id, in the order they are drawn along a side. */
	ports: Record<string, PortSpec>;
	/** Card size in the layout's own units. Default 240 by 80. */
	width?: number;
	height?: number;
}

export type Blocks = Record<string, BlockSpec>;

/** The spec of a node's type; a type the set does not have (`constructor` too) has none. */
export const blockOf = (blocks: Blocks, type = ""): BlockSpec | undefined =>
	Object.hasOwn(blocks, type) ? blocks[type] : undefined;
export type { Endpoint, Rejection };
export type IsValidConnection = (from: Endpoint, to: Endpoint, flow: CanvasDoc) => boolean;

/** Declares the block types of a flow; the object is returned as is, typed. */
export function defineBlocks<const B extends Blocks>(blocks: B): B {
	return blocks;
}

/** The ports of a node as the canvas draws them. A node of an unknown type has none. */
export function portsOf(blocks: Blocks, node: CanvasNode): PortDef[] {
	const spec = blockOf(blocks, node.type);
	if (!spec) return [];
	return Object.entries(spec.ports).map(([id, p]) => ({
		id,
		kind: p.kind,
		side: p.side ?? (p.kind === "source" ? "right" : "left"),
		label: p.label,
		tone: p.tone,
	}));
}

function portOf(blocks: Blocks, flow: CanvasDoc, e: Endpoint): PortSpec | undefined {
	const node = flow.nodes.find((n) => n.id === e.node);
	return blockOf(blocks, node?.type)?.ports[e.port];
}

/** `undefined` when `from` may connect to `to`, else the reason, in the order the checks run. */
export function checkConnection(
	blocks: Blocks,
	flow: CanvasDoc,
	from: Endpoint,
	to: Endpoint,
	isValid?: IsValidConnection
): Rejection | undefined {
	const source = portOf(blocks, flow, from);
	const target = portOf(blocks, flow, to);
	if (!source || !target) return "unknown";
	if (from.node === to.node) return "self";
	if (source.kind !== "source" || target.kind !== "target") return "direction";
	if (target.accepts && (source.type === undefined || !target.accepts.includes(source.type)))
		return "type";
	const used = flow.edges.filter((e) => e.fromNode === from.node && e.fromPort === from.port);
	if (used.some((e) => e.toNode === to.node && e.toPort === to.port)) return "duplicate";
	if (source.max !== undefined && used.length >= source.max) return "full";
	if (isValid && !isValid(from, to, flow)) return "custom";
	return undefined;
}

/** Every target port `from` may connect to. */
export function validTargets(
	blocks: Blocks,
	flow: CanvasDoc,
	from: Endpoint,
	isValid?: IsValidConnection
): Endpoint[] {
	const found: Endpoint[] = [];
	for (const node of flow.nodes)
		for (const port of portsOf(blocks, node)) {
			if (port.kind !== "target") continue;
			const to = { node: node.id, port: port.id };
			if (checkConnection(blocks, flow, from, to, isValid) === undefined) found.push(to);
		}
	return found;
}
