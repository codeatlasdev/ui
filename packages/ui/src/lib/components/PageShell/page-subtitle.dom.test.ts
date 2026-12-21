import { afterAll, beforeAll, describe, expect, it } from "bun:test";
import { createRawSnippet } from "svelte";
import {
	byRole,
	byText,
	checkA11y,
	render,
} from "../../../../tests/_helpers/dom-layer/render.svelte.ts";
import { applySheet } from "../../../../tests/_helpers/dom-layer/sheet.ts";
import PageShell from "./PageShell.svelte";

const cleanups: (() => void)[] = [];
beforeAll(() => {
	for (const sheet of ["../../styles/tokens.css", "./page-shell.css"])
		cleanups.push(applySheet(new URL(sheet, import.meta.url)));
});
afterAll(() => {
	for (const c of cleanups) c();
});

const rows = createRawSnippet(() => ({ render: () => "<p>Rows</p>" }));

describe("PageShell subtitle (#1830)", () => {
	for (const density of ["compact", "comfortable"] as const)
		it(`${density}: a visible line under the title that ends in an ellipsis`, async () => {
			const { container } = render(PageShell, {
				title: "Deals",
				subtitle: "Q3 2026 · 128 open deals in 4 pipelines",
				density,
				children: rows,
			});
			const line = byText(container, "Q3 2026 · 128 open deals in 4 pipelines");
			expect(container.querySelector("h1")?.textContent).toBe("Deals");
			const style = getComputedStyle(line);
			expect(style.display).not.toBe("none");
			expect(style.whiteSpace).toBe("nowrap");
			expect(style.textOverflow).toBe("ellipsis");
			expect(await checkA11y(container)).toHaveNoViolations();
		});
});
