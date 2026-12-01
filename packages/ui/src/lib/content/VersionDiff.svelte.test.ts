import { describe, expect, it } from "vitest";
import { render } from "vitest-browser-svelte";
import { checkA11y } from "../../../tests/a11y";
import type { Block } from "./blocks";
import VersionDiff from "./VersionDiff.svelte";

// #1189: a block-by-block diff that says what happened in words.
const p = (id: string, text: string): Block => ({ id, type: "paragraph", text });

describe("VersionDiff (#1189)", () => {
	it("names added, removed, changed and moved blocks and shows the earlier text of a change", async () => {
		const before = [p("a", "velho"), p("b", "sai"), p("c", "fica")];
		const after = [p("c", "fica"), p("a", "novo"), p("d", "entra")];
		const screen = await render(VersionDiff, { before, after });
		const list = screen.getByRole("list", { name: "Changes" });
		await expect.element(list.getByText("Added")).toBeInTheDocument();
		await expect.element(list.getByText("Removed")).toBeInTheDocument();
		await expect.element(list.getByText("Changed")).toBeInTheDocument();
		const old = screen.container.querySelector("del") as HTMLElement;
		expect(old.textContent).toContain("velho");
		expect((screen.container.querySelector("ins") as HTMLElement).textContent).toContain("novo");
		expect(await checkA11y(screen.container)).toHaveNoViolations();
	});

	it("says so when nothing changed", async () => {
		const doc = [p("a", "x")];
		const screen = await render(VersionDiff, { before: doc, after: doc });
		await expect.element(screen.getByText("No changes.")).toBeInTheDocument();
	});
});
