import { describe, expect, it } from "bun:test";
import {
	byRole,
	checkA11y,
	queryByRole,
	render,
} from "../../../../tests/_helpers/dom-layer/render.svelte.ts";
import Harness from "./RecordHeader.test.svelte";

describe("RecordHeader (#1839)", () => {
	it("names the record, copies its id and holds one primary and a More actions menu", async () => {
		const { container } = render(Harness, {});
		const header = container.querySelector("header.ca-record-header");
		expect(byRole(container, "heading", { name: "Nightly import" }).tagName).toBe("H2");
		expect(header?.querySelector(".ca-record-header__meta")?.textContent).toBe(
			"Succeeded · v12 · 2 h ago"
		);
		expect(header?.querySelector(".ca-record-header__id")?.textContent).toContain("run_8f2c41");
		expect(byRole(container, "button", { name: "Copy run_8f2c41" })).toBeTruthy();
		expect(byRole(container, "button", { name: "Re-run" })).toBeTruthy();
		expect(byRole(container, "button", { name: "More actions" })).toBeTruthy();
		expect(await checkA11y(container)).toHaveNoViolations();
	});

	it("a title alone renders no id, meta or action slots", async () => {
		const { container } = render(Harness, { full: false });
		expect(container.querySelector(".ca-record-header__id")).toBeNull();
		expect(container.querySelector(".ca-record-header__meta")).toBeNull();
		expect(container.querySelector(".ca-record-header__actions")).toBeNull();
		expect(queryByRole(container, "button")).toBeNull();
		expect(await checkA11y(container)).toHaveNoViolations();
	});
});
