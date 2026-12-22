// What `codeatlas-ui migrate-react` found, and how it prints as text.
import type { Equivalent } from "./equivalents.ts";

export interface ReactImport {
	line: number;
	/** Module specifier. */
	source: string;
	/** Imported binding (`Button`), or the package for a namespace/default import of a primitive. */
	imported: string;
	row?: Equivalent;
}

/** A prop the table cannot rewrite without reading the handler. */
export interface LeftProp {
	file: string;
	line: number;
	component: string;
	prop: string;
	note: string;
}

export interface FoundImport extends Omit<ReactImport, "row"> {
	file: string;
	/** The components that replace it; empty when none does. */
	to: string[];
	/** The issue that tracks the missing component, and what to do until it exists. */
	gap?: Equivalent["gap"];
	workaround?: string;
}

/** The `--json` document. */
export interface ReactReport {
	imports: FoundImport[];
	/** The `.svelte` files whose props were renamed, or would be without `--write`. */
	changed: string[];
	left: LeftProp[];
}

export const importLine = (f: FoundImport): string =>
	`  ${f.file}:${f.line} ${f.imported} -> ${f.gap ? `no component (gap #${f.gap}): ${f.workaround}` : f.to.join(", ")}`;

export function closingLines({ changed, left }: ReactReport, write: boolean): string[] {
	const out: string[] = [];
	if (changed.length && !write)
		out.push(`${changed.length} file(s) would change. Re-run with --write to apply.`);
	if (left.length) out.push(`\nleft ${left.length} prop${left.length === 1 ? "" : "s"}:`);
	for (const l of left) out.push(`  ${l.file}:${l.line} ${l.component} ${l.prop}: ${l.note}`);
	return out;
}
