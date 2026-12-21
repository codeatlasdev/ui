import { describe, expect, it, mock } from "bun:test";
import { flushSync } from "svelte";
import {
	byRole,
	checkA11y,
	click,
	press,
	render,
} from "../../../../tests/_helpers/dom-layer/render.svelte.ts";
import Harness from "./FeedList.test.svelte";

const active = (box: HTMLElement) =>
	document.getElementById(box.getAttribute("aria-activedescendant") ?? "")?.textContent;

describe("FeedList selectable (#1814)", () => {
	it("is a listbox of options; arrows move the active row, Enter selects it", async () => {
		const onselect = mock();
		const { container } = render(Harness, { onselect });
		const box = byRole(container, "listbox", { name: "Conversations" });
		// A listbox is a Tab stop whether or not it overflows (happy-dom lays out nothing: no overflow).
		expect(box.tabIndex).toBe(0);
		expect([...box.querySelectorAll("[role='option']")].map((o) => o.textContent)).toEqual([
			"Maria",
			"Joao",
			"Ana",
		]);
		box.focus();
		flushSync();
		expect(active(box)).toBe("Maria");
		await press(box, "ArrowDown");
		expect(active(box)).toBe("Joao");
		await press(box, "End");
		expect(active(box)).toBe("Ana");
		await press(box, "Enter");
		expect(onselect).toHaveBeenCalledWith("c1");
		const chosen = box.querySelector("[aria-selected='true']");
		expect(chosen?.textContent).toBe("Ana");
		expect(box.querySelectorAll("[aria-selected='true']")).toHaveLength(1);
		expect(box.querySelectorAll("[data-highlighted]")).toHaveLength(1);
		expect(await checkA11y(container)).toHaveNoViolations();
		// The keyboard highlight (the focus indicator of an option) leaves with the focus.
		box.blur();
		flushSync();
		expect(box.querySelectorAll("[data-highlighted]")).toHaveLength(0);
	});

	it("a click selects; the active row keeps its item when new ones arrive on top", async () => {
		const onselect = mock();
		const { container, exports } = render(Harness, { onselect });
		const box = byRole(container, "listbox", { name: "Conversations" });
		await click(byRole(box, "option", { name: "Joao" }));
		expect(onselect).toHaveBeenCalledWith("c2");
		expect(active(box)).toBe("Joao");
		(exports.arrive as (c: { id: string; name: string }) => void)({
			id: "c4",
			name: "Bia",
		});
		flushSync();
		expect(byRole(box, "option", { name: "Bia" })).toBeTruthy();
		expect(active(box)).toBe("Joao");
		await press(box, "ArrowUp");
		expect(active(box)).toBe("Maria");
	});
});
