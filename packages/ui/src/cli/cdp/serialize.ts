// A function and its argument as source text for `Runtime.evaluate`: what the detectors pass, RegExp included.

/** `value` as a JavaScript expression. */
export function literal(value: unknown): string {
	if (value === undefined) return "undefined";
	if (value instanceof RegExp)
		return `new RegExp(${JSON.stringify(value.source)}, ${JSON.stringify(value.flags)})`;
	if (typeof value === "number" && !Number.isFinite(value)) return String(value);
	if (Array.isArray(value)) return `[${value.map(literal).join(",")}]`;
	if (value !== null && typeof value === "object")
		return `{${Object.entries(value)
			.map(([k, v]) => `${JSON.stringify(k)}:${literal(v)}`)
			.join(",")}}`;
	// A line separator is legal in JSON and was not in a string literal; `<` needs nothing: this is never HTML.
	return JSON.stringify(value)
		.replace(/\u2028/g, "\\u2028")
		.replace(/\u2029/g, "\\u2029");
}

/** The expression that calls `fn` with `arg` in the page. */
export const callExpression = (fn: (arg: never) => unknown, arg?: unknown) =>
	`(${fn.toString()})(${literal(arg)})`;
