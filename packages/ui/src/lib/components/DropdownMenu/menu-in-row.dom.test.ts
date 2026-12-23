import { describe, expect, it } from "bun:test";
import { stubPopoverApi } from "../../../../tests/_helpers/dom-layer/popover.ts";
import {
	byRole,
	click,
	press,
	render,
	until,
} from "../../../../tests/_helpers/dom-layer/render.svelte.ts";
import Harness from "./MenuInRow.test.svelte";

stubPopoverApi();
const setup = () => {
	const log: string[] = [];
	const { container } = render(Harness, { onlog: (what: string) => void log.push(what) });
	const trigger = byRole(container, "button", { name: "More", exact: true });
	const item = () => until(() => document.querySelector<HTMLElement>(".ca-dropdown-item"));
	return { log, container, trigger, item };
};

describe("a menu inside a clickable row (#2682)", () => {
	it("opening it and choosing an item do not press the row", async () => {
		const { log, trigger, item } = setup();
		await click(trigger);
		expect(log).toEqual([]);
		await click(await item());
		expect(log).toEqual(["item"]);
	});

	it.each(["Enter", " "])("nor does the %p key, on the trigger or on the item", async (key) => {
		const { log, trigger, item } = setup();
		await press(trigger, key);
		expect(log).toEqual([]);
		await press(await item(), key);
		expect(log).toEqual(["item"]);
	});

	it("a press on the row itself still reaches it, and so does a link of the menu: the router needs its click", async () => {
		const { log, container, trigger } = setup();
		await click(container.querySelector<HTMLElement>('[data-testid="row"]') as HTMLElement);
		expect(log).toEqual(["ROW"]);
		await click(trigger);
		await click(await until(() => document.querySelector<HTMLElement>('a[href="#open"]')));
		expect(log).toEqual(["ROW", "ROW"]);
	});
});
