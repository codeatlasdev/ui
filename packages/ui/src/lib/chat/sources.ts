// What a turn read, and the citation markers that point at it.
import type { ChatTool, ChatTurn, RunRecord, TurnPart, TurnSourceItem } from "./types.js";

/** Every part, those inside subagents after their subagent. */
export const flat = (parts: readonly TurnPart[]): TurnPart[] =>
	parts.flatMap((p) => (p.kind === "subagent" ? [p, ...flat(p.parts)] : [p]));

function named(tools: Map<string, ChatTool>, part: TurnPart): TurnSourceItem[] {
	if (part.kind === "activity" && part.activityType === "sources") {
		const { items } = part.content as { items?: TurnSourceItem[] };
		return Array.isArray(items) ? items : [];
	}
	// Failed, denied and running calls read nothing.
	if (part.kind !== "tool" || part.state !== "done") return [];
	try {
		return tools.get(part.name)?.sources?.(part.output, part.input) ?? [];
	} catch {
		return [];
	}
}

export function sourcesOf(
	tools: Map<string, ChatTool>,
	turn: ChatTurn,
	runs: readonly RunRecord[]
): TurnSourceItem[] | undefined {
	const all = [
		...flat(turn.parts).flatMap((p) => named(tools, p)),
		...runs.filter((r) => r.questionId === turn.id).flatMap((r) => r.sources ?? []),
	];
	const once = new Map(all.map((s) => [s.key ?? s.url ?? s.title, s]));
	return once.size ? [...once.values()] : undefined;
}

/** Code is left as written: markers are only markers in prose. */
const CODE = /(```[\s\S]*?(?:```|$)|`[^`\n]*`)/;
const MARKER = /( ?)\[(#[^\]\n]{1,80}|\d{1,3})\](?:\(([^)\n]{0,2048})\))?/g;
/** A marker cut by the stream. */
const HALF = / ?\[#?[^\]\n]{0,80}$/;

function indexOf(sources: readonly TurnSourceItem[], marker: string) {
	if (!marker.startsWith("#")) return Number(marker) - 1;
	return sources.findIndex((s) => s.key === marker.slice(1));
}

/**
 * `[#key]` and `[n]` become links `#ca-cite-n` that a view draws as chips; a marker with no source
 * disappears with the space before it. Without `link`, every marker is removed (copy).
 */
export function citeSources(
	text: string,
	sources: readonly TurnSourceItem[] | undefined,
	{ streaming = false, link = true } = {}
): string {
	const parts = text.split(CODE);
	return parts
		.map((part, i) => {
			if (i % 2) return part;
			const whole = streaming && i === parts.length - 1 ? part.replace(HALF, "") : part;
			return whole.replace(MARKER, (match, space, marker, href) => {
				// A link of the text that is not a marker: `[1](https://…)` keeps its address.
				if (href !== undefined && !marker.startsWith("#")) return match;
				const n = indexOf(sources ?? [], marker);
				if (n < 0 || n >= (sources?.length ?? 0)) return marker.startsWith("#") ? "" : match;
				return link ? `${space}[${n + 1}](#ca-cite-${n + 1})` : "";
			});
		})
		.join("");
}
