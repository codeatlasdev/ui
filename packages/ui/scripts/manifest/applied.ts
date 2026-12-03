import { existsSync, readFileSync, statSync } from "node:fs";
import { dirname, join } from "node:path";

/** The source of a component and of every file it reaches through relative imports (`.svelte`, `.ts`): the
 * code that can write a class on the component's behalf (a calendar frame, a child row). */
export function reachableSources(file: string): string[] {
	const seen = new Set<string>();
	const out: string[] = [];
	const visit = (path: string) => {
		if (seen.has(path)) return;
		seen.add(path);
		const text = readFileSync(path, "utf8");
		out.push(text);
		for (const m of text.matchAll(/(?:from|import)\s+['"](\.[^'"]+)['"]/g)) {
			const base = join(dirname(path), m[1] as string);
			const hit = [base, base.replace(/\.js$/, ".ts"), `${base}.ts`, join(base, "index.ts")].find(
				(f) => /\.(svelte|ts)$/.test(f) && existsSync(f) && statSync(f).isFile()
			);
			if (hit) visit(hit);
		}
	};
	visit(file);
	return out;
}

/** The `ca-` words that markup or script writes, sorted for prefix lookups, plus the static stems an
 * interpolation completes (`ca-btn--{variant}`, `ca-x--${v}`). `<style>` blocks and comments are removed (a
 * selector is not an application). Only a source that mentions `ca-` can apply a part. */
export interface AppliedIndex {
	words: string[];
	stems: Set<string>;
}
export function appliedIndex(sources: Iterable<string>): AppliedIndex {
	const words = new Set<string>();
	const stems = new Set<string>();
	const word = /(?<![A-Za-z0-9_-])ca-[A-Za-z0-9_-]*/g;
	const stem = /(?<![A-Za-z0-9_-])(ca-[A-Za-z0-9_-]*)(?=\{|\$\{)/g;
	for (const raw of sources) {
		if (!raw.includes("ca-")) continue;
		const text = raw
			.replace(/<style[\s\S]*?<\/style>/g, "")
			.replace(/\/\*[\s\S]*?\*\/|<!--[\s\S]*?-->/g, "");
		for (const m of text.matchAll(word)) words.add(m[0]);
		for (const m of text.matchAll(stem)) stems.add(m[1] as string);
	}
	return { words: [...words].sort(), stems };
}

/** True when `name` starts an applied word, or its static stem precedes an interpolation. */
export function isApplied(name: string, { words, stems }: AppliedIndex): boolean {
	let lo = 0;
	let hi = words.length;
	while (lo < hi) {
		const mid = (lo + hi) >> 1;
		if ((words[mid] as string) < name) lo = mid + 1;
		else hi = mid;
	}
	if (words[lo]?.startsWith(name)) return true;
	const candidates = [name.replace(/[A-Za-z0-9]+$/, ""), name.match(/^(.*?(?:--|__))[^-_]/)?.[1]];
	return candidates.some((s) => !!s && s.length > 3 && stems.has(s));
}
