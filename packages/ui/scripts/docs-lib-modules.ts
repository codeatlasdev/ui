// The app modules a docs page shows (`src/lib/messages.ts`, `src/lib/tones.ts`), so its samples can import them.

/**
 * The app's copy module, as the docs show it: a `ts` fence opening with `// src/lib/messages.ts`.
 * A page shows the keys each recipe reads in its own fence, all of one file, so a page's fences are
 * merged into one `export const m` that its samples import (in place of `#lib/messages.ts`). A fence
 * that is not a plain `export const m = {…}` (a per-locale module) is shown, not merged.
 */
const MESSAGES_FENCE =
	/^```ts[^\n]*\n\s*\/\/ src\/lib\/messages\.ts[^\n]*\nexport const m = \{[\s\S]*?^```/gm;

/** Lines a page tells the reader to add inside the `m` their app has: merged like any other fence. */
const MESSAGES_ADD = /^```ts[^\n]*\n\s*\/\/ src\/lib\/messages\.ts: add inside m\n([\s\S]*?)^```/gm;

/** Any other app module a page shows: a `ts` fence whose first line is `// src/lib/<file>`. */
const LIB_FENCE = /^```ts[^\n]*\n\s*\/\/ src\/lib\/([\w.-]+)[^\n]*\n([\s\S]*?)^```/gm;

export interface LibModule {
	/** File written next to the samples, `<page stem>_<name>.ts`. */
	file: string;
	/** Module name an app imports: `messages.ts`, `landing.ts`, `map-state.svelte.ts`. */
	name: string;
	code: string;
}

/**
 * The app modules one docs page shows: its `export const m` fences merged into `messages.ts`, and every
 * other `// src/lib/<file>` fence verbatim as its own module (a shared-state module, per-locale copy).
 * Fences elsewhere (`src/hooks.server.ts`) are not under `src/lib` and stay display-only.
 */
export function libModules(markdown: string, stem: string): LibModule[] {
	const messages = [
		...[...markdown.matchAll(MESSAGES_FENCE)].map((x) => x[0]),
		...[...markdown.matchAll(MESSAGES_ADD)].map((x) => `export const m = {\n${x[1]}};`),
	];
	const out: LibModule[] = messages.length
		? [{ file: `${stem}_messages.ts`, name: "messages.ts", code: mergeMessages(messages) }]
		: [];
	for (const m of markdown.matchAll(LIB_FENCE)) {
		const name = m[1];
		if (name === "messages.ts" && messages.length) continue;
		out.push({ file: `${stem}_${name.endsWith(".ts") ? name : `${name}.ts`}`, name, code: m[2] });
	}
	return out;
}

/** Points `#lib/<name>.ts` (Kit 3) and `$lib/<name>` (Kit 2) at the page's module files. */
export function rewriteLib(code: string, modules: LibModule[]): string {
	return code.replace(/(["'])(?:#lib\/([\w.-]+)|\$lib\/([\w.-]+))\1/g, (whole, q, kit3, kit2) => {
		const spec: string = kit3 ?? kit2;
		const hit = modules.find(
			(x) => x.name === spec || x.name === `${spec}.ts` || x.name.replace(/\.ts$/, "") === spec
		);
		return hit ? `${q}./${hit.file}${q}` : whole;
	});
}

/**
 * Merges the `export const m = { … } as const;` bodies of one page into a module. Two fences may
 * repeat a top-level key only when the repeat is identical (`brand` in two recipes); a differing
 * repeat means the recipes disagree about one key, which an app copying both would hit.
 */
export function mergeMessages(fences: string[]): string {
	const entries = new Map<string, string>();
	for (const fence of fences) {
		const open = fence.indexOf("{", fence.indexOf("export const m"));
		const close = fence.lastIndexOf("}");
		const body = fence.slice(open + 1, close);
		// Top-level `key: value,` entries: a key at depth 0 up to the comma that ends its value.
		let depth = 0;
		let start = 0;
		const parts: string[] = [];
		for (let i = 0; i < body.length; i++) {
			const c = body[i];
			if ("{[(".includes(c)) depth++;
			else if ("}])".includes(c)) depth--;
			else if (c === "," && depth === 0) {
				parts.push(body.slice(start, i));
				start = i + 1;
			}
		}
		parts.push(body.slice(start));
		for (const part of parts.map((x) => x.trim()).filter(Boolean)) {
			const key = part.match(/^(\w+)\s*:/)?.[1];
			if (!key) throw new Error(`messages fence: cannot read a key from "${part.slice(0, 40)}"`);
			const prev = entries.get(key);
			if (prev !== undefined && prev.replace(/\s+/g, "") !== part.replace(/\s+/g, ""))
				throw new Error(`messages fences define "${key}" twice with different values`);
			entries.set(key, part);
		}
	}
	return `export const m = {\n${[...entries.values()].join(",\n")}\n} as const;\n`;
}
