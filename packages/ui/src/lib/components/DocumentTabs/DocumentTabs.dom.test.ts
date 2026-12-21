import { describe, expect, it, mock } from "bun:test";
import {
	byRole,
	checkA11y,
	click,
	fill,
	press,
	render,
} from "../../../../tests/_helpers/dom-layer/render.svelte.ts";
import Harness from "./DocumentTabs.test.svelte";

const tabsOf = (root: HTMLElement) => [...root.querySelectorAll<HTMLElement>("[role='tab']")];
const names = (root: HTMLElement) => tabsOf(root).map((t) => t.textContent?.trim());
const tab = (root: HTMLElement, label: string) =>
	tabsOf(root).find(
		(t) => t.querySelector(".ca-doctab__label")?.textContent === label
	) as HTMLElement;
const value = (root: HTMLElement) => root.querySelector("[data-testid='value']")?.textContent;

describe("DocumentTabs (#1805)", () => {
	it("is a named tablist with one tab stop; status and pin join the names", async () => {
		const { container } = render(Harness);
		const list = byRole(container, "tablist", { name: "Editors" });
		expect(names(container)).toEqual([
			"README, pinned",
			"notes.md, unsaved changes",
			"app.ts",
			"build.log, working",
		]);
		expect(tabsOf(container).map((t) => t.tabIndex)).toEqual([-1, 0, -1, -1]);
		expect(tab(container, "notes.md").getAttribute("aria-selected")).toBe("true");
		const hint = document.getElementById(
			tab(container, "app.ts").getAttribute("aria-describedby") ?? ""
		);
		expect(hint?.textContent).toBe(
			"Delete closes the tab. Alt and the arrow keys move it. F2 renames it."
		);
		// The actions stay out of the scrolling strip, so overflow never hides them.
		expect(list.contains(byRole(container, "button", { name: "New tab" }))).toBe(false);
		expect(await checkA11y(container)).toHaveNoViolations();
	});

	it("arrows move focus and select; manual activation waits for Enter", async () => {
		const { container, unmount } = render(Harness);
		await press(tab(container, "notes.md"), "ArrowRight");
		expect(document.activeElement).toBe(tab(container, "app.ts"));
		expect(value(container)).toBe("app");
		await press(tab(container, "app.ts"), "Home");
		expect(value(container)).toBe("readme");
		unmount();
		const manual = render(Harness, { activation: "manual" }).container;
		await press(tab(manual, "notes.md"), "End");
		expect(document.activeElement).toBe(tab(manual, "build.log"));
		expect(value(manual)).toBe("notes");
		await click(tab(manual, "build.log"));
		expect(value(manual)).toBe("log");
	});

	it("Delete, the middle click and the X close; the neighbour takes focus and selection", async () => {
		const onclose = mock();
		const { container } = render(Harness, { onclose });
		await press(tab(container, "notes.md"), "Delete");
		expect(onclose).toHaveBeenLastCalledWith("notes");
		expect(names(container)).toEqual(["README, pinned", "app.ts", "build.log, working"]);
		expect(value(container)).toBe("app");
		await new Promise((r) => setTimeout(r, 0));
		expect(document.activeElement).toBe(tab(container, "app.ts"));
		await press(tab(container, "README"), "Delete");
		expect(onclose).toHaveBeenCalledTimes(1);
		tab(container, "build.log").dispatchEvent(
			new MouseEvent("auxclick", { button: 1, bubbles: true })
		);
		expect(onclose).toHaveBeenLastCalledWith("log");
		await click(tab(container, "app.ts").querySelector(".ca-doctab__close") as Element);
		expect(onclose).toHaveBeenLastCalledWith("app");
		expect(names(container)).toEqual(["README, pinned"]);
		expect(tab(container, "README").querySelector(".ca-doctab__close")).toBeNull();
	});

	it("Alt+arrows move a tab, never into the pinned ones, and keep its focus", async () => {
		const onreorder = mock();
		const { container } = render(Harness, { onreorder });
		await press(tab(container, "notes.md"), "ArrowRight", { altKey: true });
		expect(onreorder).toHaveBeenLastCalledWith({ id: "notes", from: 1, to: 2 });
		expect(names(container)[2]).toBe("notes.md, unsaved changes");
		await new Promise((r) => setTimeout(r, 0));
		expect(document.activeElement).toBe(tab(container, "notes.md"));
		await press(tab(container, "app.ts"), "ArrowLeft", { altKey: true });
		expect(onreorder).toHaveBeenCalledTimes(1);
		expect(value(container)).toBe("notes");
	});

	it("F2 renames in place: Enter keeps the name, Escape drops it", async () => {
		const onrename = mock();
		const { container } = render(Harness, { onrename });
		await press(tab(container, "app.ts"), "F2");
		const field = byRole(container, "textbox", { name: "Rename app.ts" }) as HTMLInputElement;
		expect(document.activeElement).toBe(field);
		expect(await checkA11y(container)).toHaveNoViolations();
		await fill(field, "main.ts");
		await press(field, "Enter");
		expect(onrename).toHaveBeenLastCalledWith("app", "main.ts");
		await new Promise((r) => setTimeout(r, 0));
		expect(document.activeElement).toBe(tab(container, "main.ts"));
		await press(tab(container, "main.ts"), "F2");
		const again = byRole(container, "textbox", { name: "Rename main.ts" }) as HTMLInputElement;
		await fill(again, "other.ts");
		await press(again, "Escape");
		expect(onrename).toHaveBeenCalledTimes(1);
		expect(tab(container, "main.ts")).toBeDefined();
	});
});
