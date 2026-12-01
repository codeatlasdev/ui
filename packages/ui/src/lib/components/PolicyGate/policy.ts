/** Throw it from the action when the server refuses because the policy was not accepted; `PolicyGate` opens. */
export class PolicyNotAcceptedError extends Error {
	override name = "PolicyNotAcceptedError";
}

export type PolicyBlock =
	| { type: "heading"; level: number; text: string }
	| { type: "paragraph"; text: string }
	| { type: "list"; items: string[] };

/**
 * Plain policy text to blocks: `#` to `######` lines are headings, runs of `- ` lines are lists, anything
 * else is a paragraph (its lines joined). Blank lines separate blocks. Markup stays text.
 */
export function parsePolicy(text: string): PolicyBlock[] {
	const blocks: PolicyBlock[] = [];
	for (const chunk of text.split(/\n\s*\n/)) {
		const lines = chunk
			.split("\n")
			.map((l) => l.trim())
			.filter(Boolean);
		if (!lines.length) continue;
		const heading = /^(#{1,6})\s+(.*)$/.exec(lines[0]);
		if (heading && lines.length === 1)
			blocks.push({ type: "heading", level: heading[1].length, text: heading[2] });
		else if (lines.every((l) => l.startsWith("- ")))
			blocks.push({ type: "list", items: lines.map((l) => l.slice(2)) });
		else blocks.push({ type: "paragraph", text: lines.join(" ") });
	}
	return blocks;
}

/**
 * Heading levels for a modal whose title is an `h2`: the smallest level in the text becomes `h3`, the
 * others keep their distance from it, and none jumps more than one level below the heading before it.
 */
export function outline(blocks: PolicyBlock[]): PolicyBlock[] {
	const levels = blocks.flatMap((b) => (b.type === "heading" ? [b.level] : []));
	const lowest = Math.min(...levels);
	let previous = 2;
	return blocks.map((b) => {
		if (b.type !== "heading") return b;
		previous = Math.min(3 + b.level - lowest, previous + 1, 6);
		return { ...b, level: previous };
	});
}
