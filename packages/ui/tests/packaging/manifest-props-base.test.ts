import { afterAll, describe, expect, it } from "bun:test";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, relative } from "node:path";
import { extractComponent } from "../../scripts/manifest/components.ts";
import { LIB } from "../../scripts/manifest/paths.ts";

// #2102: the "Also accepts" line of a component's skill reference is one table cell, so a base type the formatter
// wrapped must come out on one line, and a `Props` alias of a shared interface must list that interface's props.
const dir = mkdtempSync(join(tmpdir(), "manifest-base-"));
afterAll(() => rmSync(dir, { recursive: true, force: true }));

function extract(files: Record<string, string>) {
	for (const [name, src] of Object.entries(files)) writeFileSync(join(dir, name), src);
	return extractComponent(
		"Wrapped",
		relative(LIB, join(dir, "Wrapped.svelte")),
		"@codeatlasdev/ui"
	);
}

describe("manifest: Props bases (#2102)", () => {
	it("prints a wrapped Omit<…> as one line, without the leading union bar", () => {
		const c = extract({
			"Wrapped.svelte": `<script lang="ts">
  import type { HTMLAttributes } from 'svelte/elements';
  interface Props
    extends Omit<
      HTMLAttributes<HTMLDivElement>,
      | "class"
      | "hidden"
    > {
    /** Shown. */
    open?: boolean;
  }
  let { open }: Props = $props();
</script>`,
		});
		expect(c.extends).toBe('Omit<HTMLAttributes<HTMLDivElement>, "class" | "hidden">');
	});

	it("a Props alias of an imported interface lists its members", () => {
		const c = extract({
			"shared.ts": "export interface Shared {\n\t/** Wait this long. */\n\tdelay?: number;\n}\n",
			"Wrapped.svelte": `<script lang="ts">
  import type { Shared } from './shared.js';
  type Props = Shared;
  let props: Props = $props();
</script>`,
		});
		expect(c.props.map((p) => [p.name, p.description])).toEqual([["delay", "Wait this long."]]);
	});
});
