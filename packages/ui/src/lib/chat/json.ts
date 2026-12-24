/** `text` without its last token (a closed string, a literal) and the `,` or `:` before it. One pass, from the end. */
function withoutTail(text: string): string {
	let end = text.trimEnd().length;
	if (text[end - 1] === '"') {
		for (let i = end - 2; i >= 0; i--) {
			if (text[i] !== '"') continue;
			let slashes = 0;
			while (text[i - 1 - slashes] === "\\") slashes++;
			if (slashes % 2 === 0) {
				end = i;
				break;
			}
			i -= slashes;
		}
	} else while (end > 0 && /[\w.+-]/.test(text[end - 1] as string)) end--;
	const kept = text.slice(0, end).trimEnd();
	return /[,:]$/.test(kept) ? kept.slice(0, -1) : kept;
}

// The two parsers events need: half-written JSON arguments and JSON Patch deltas.

/** A value from JSON that may still be arriving: open strings, arrays and objects are closed. */
export function parsePartial(source: string | undefined): unknown {
	if (!source) return {};
	try {
		return JSON.parse(source);
	} catch {
		const open: string[] = [];
		let inString = false;
		for (let i = 0; i < source.length; i++) {
			const c = source[i];
			if (inString) {
				if (c === "\\") i++;
				else if (c === '"') inString = false;
			} else if (c === '"') inString = true;
			else if (c === "{") open.push("}");
			else if (c === "[") open.push("]");
			else if (c === "}" || c === "]") open.pop();
		}
		let text = inString ? `${source.replace(/\\(u[\da-fA-F]{0,3})?$/, "")}"` : source;
		const close = open.reverse().join("");
		// Drop the unfinished tail (a key without a value, a half literal) until it parses.
		for (let tries = 0; tries < 4; tries++) {
			try {
				return JSON.parse(text + close);
			} catch {
				const cut = withoutTail(text);
				if (cut === text) break;
				text = cut;
			}
		}
		return {};
	}
}

const UNSAFE = new Set(["__proto__", "constructor", "prototype"]);

/** RFC 6902 on a copy of `target`. Throws on a path that does not exist or reaches a prototype. */
export function applyPatch(target: unknown, patch: readonly any[]): unknown {
	// JSON, not structuredClone: the target may be a reactive proxy, and protocol state is JSON.
	const root: any = { "": JSON.parse(JSON.stringify(target ?? {})) };
	const locate = (pointer: string) => {
		const keys = `/${pointer}`
			.replace(/^\/\/?/, "/")
			.split("/")
			.map((k) => k.replace(/~1/g, "/").replace(/~0/g, "~"));
		let node = root;
		for (let i = 0; i < keys.length - 1; i++) {
			const key = keys[i] as string;
			if (UNSAFE.has(key) || node[key] === null || typeof node[key] !== "object")
				throw new Error(`bad path ${pointer}`);
			node = node[key];
		}
		const key = keys[keys.length - 1] as string;
		if (UNSAFE.has(key)) throw new Error(`bad path ${pointer}`);
		return { node, key };
	};
	const remove = (pointer: string) => {
		const { node, key } = locate(pointer);
		const value = node[key];
		if (value === undefined) throw new Error(`bad path ${pointer}`);
		if (Array.isArray(node)) node.splice(Number(key), 1);
		else delete node[key];
		return value;
	};
	const add = (pointer: string, value: unknown, replace = false) => {
		const { node, key } = locate(pointer);
		if (Array.isArray(node))
			node.splice(key === "-" ? node.length : Number(key), replace ? 1 : 0, value);
		else node[key] = value;
	};
	for (const op of patch) {
		if (op.op === "add") add(op.path, structuredClone(op.value));
		else if (op.op === "replace") add(op.path, structuredClone(op.value), true);
		else if (op.op === "remove") remove(op.path);
		else if (op.op === "move") add(op.path, remove(op.from));
		else if (op.op === "copy") {
			const from = locate(op.from);
			add(op.path, structuredClone(from.node[from.key]));
		} else if (op.op === "test") {
			const at = locate(op.path);
			if (JSON.stringify(at.node[at.key]) !== JSON.stringify(op.value))
				throw new Error(`test failed ${op.path}`);
		}
	}
	return root[""];
}
