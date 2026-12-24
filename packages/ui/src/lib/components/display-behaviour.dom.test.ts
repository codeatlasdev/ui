import { describe, expect, it } from "bun:test";
import {
	byRole,
	checkA11y,
	press,
	render,
	until,
} from "../../../tests/_helpers/dom-layer/render.svelte.ts";
import Harness from "./display-behaviour.test.svelte";

describe("vertical tabs (#2821) and a snippet tooltip (#2596)", () => {
	it("moves down the column and says its orientation", async () => {
		const { container } = render(Harness);
		const first = byRole(container, "tab", { name: "General" });
		const second = byRole(container, "tab", { name: "Network" });
		expect(byRole(container, "tablist").getAttribute("aria-orientation")).toBe("vertical");
		first.focus();
		await press(first, "ArrowDown");
		expect(document.activeElement).toBe(second);
		expect(second.getAttribute("aria-selected")).toBe("true");
		expect(await checkA11y(container)).toHaveNoViolations();
	});

	it("describes its trigger with the snippet", async () => {
		const { container } = render(Harness);
		const trigger = byRole(container, "button", { name: "Sync" });
		trigger.focus();
		const id = await until(() => trigger.getAttribute("aria-describedby"));
		const tip = await until(() => document.getElementById(id));
		expect(tip.textContent).toContain("Sync nowLast run");
	});
});
