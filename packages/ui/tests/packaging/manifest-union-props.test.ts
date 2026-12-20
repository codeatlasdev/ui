import { afterAll, describe, expect, it } from "bun:test";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, relative } from "node:path";
import { extractComponent } from "../../scripts/manifest/components.ts";
import { LIB } from "../../scripts/manifest/paths.ts";

const dir = mkdtempSync(join(tmpdir(), "manifest-union-"));
afterAll(() => rmSync(dir, { recursive: true, force: true }));

/** The documented props of a component written to `dir`, by name. */
function propsOf(src: string) {
	const file = join(dir, "Union.svelte");
	writeFileSync(file, src);
	const c = extractComponent("Union", relative(LIB, file), "@codeatlasdev/ui");
	return new Map(c.props.map((p) => [p.name, p]));
}

// The shape of Button (#1892): the element changes with `href`, and a prop means a different thing on each.
const LINK_OR_BUTTON = `<script lang="ts">
  interface Own {
    /** Renders an \`<a>\`. */
    href?: string;
  }
  type LinkProps = Own & {
    href: string;
    /** MIME type hint of the linked resource. */
    type?: string;
    form?: never;
  };
  type ButtonProps = Own & {
    href?: undefined;
    /** Button type, default \`'button'\`. */
    type?: 'button' | 'submit' | 'reset';
    /** \`id\` of the \`<form>\` this button submits. */
    form?: string;
  };
  type Props = LinkProps | ButtonProps;
  let { href, type, form }: Props = $props();
</script>
<button {type} {form}>{href}</button>`;

describe("manifest: props typed as a union of shapes (#1892)", () => {
	it("documents a prop one shape forbids (never) from the shape that takes it", () => {
		const form = propsOf(LINK_OR_BUTTON).get("form");
		expect(form?.type).toBe("string");
		expect(form?.description).toContain("<form>");
	});

	it("keeps the docs of every shape that declares a prop, each under its condition", () => {
		const type = propsOf(LINK_OR_BUTTON).get("type");
		expect(type?.description).toContain("MIME type hint");
		expect(type?.description).toContain("Button type");
		expect(type?.description).toMatch(/with `href`/i);
		expect(type?.description).toMatch(/without `href`/i);
		expect(type?.type).toContain("'submit'");
	});

	it("keeps the shared doc of a prop each shape narrows, and its optionality", () => {
		const href = propsOf(LINK_OR_BUTTON).get("href");
		expect(href?.description).toBe("Renders an `<a>`.");
		expect(href?.optional).toBe(true);
	});
});
