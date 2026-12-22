// Values and errors of the page as Playwright writes them, so a finding reads the same with either driver (#2216).
export interface Remote {
	type: string;
	value?: unknown;
	description?: string;
	unserializableValue?: string;
	preview?: { subtype?: string; properties: { name: string; value: string }[] };
}

/** One console argument as Playwright writes it: `bad {a: 1} 7`. */
export function text(a: Remote): string {
	if (a.type === "string") return String(a.value);
	const p = a.preview;
	if (!p || p.subtype === "error") return String(a.description ?? a.unserializableValue ?? a.value);
	const list = p.properties
		.map((q) => (p.subtype === "array" ? q.value : `${q.name}: ${q.value}`))
		.join(", ");
	return p.subtype === "array" ? `[${list}]` : p.subtype ? String(a.description) : `{${list}}`;
}
/** A thrown value as an Error with its own name, message and stack. */
export function errorOf(d: { text: string; exception?: Remote }): Error {
	const stack: string = d.exception?.description ?? d.text;
	const [, name, message] = /^(\w*Error): ([\s\S]*?)(?:\n {4}at |$)/.exec(stack) ?? [];
	const error = new Error(message ?? stack);
	if (name) error.name = name;
	error.stack = stack;
	return error;
}
