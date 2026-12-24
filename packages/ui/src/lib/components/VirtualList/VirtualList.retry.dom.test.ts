import { describe, expect, it, mock } from "bun:test";
import { flushSync } from "svelte";
import {
	checkA11y,
	click,
	queryByRole,
	render,
} from "../../../../tests/_helpers/dom-layer/render.svelte.ts";
import Harness from "./VirtualList.retry.test.svelte";

const settle = async () => {
	for (let i = 0; i < 20; i++) {
		await new Promise((r) => setTimeout(r, 0));
		flushSync();
	}
};

async function list(mode: string) {
	const onload = mock();
	const view = render(Harness, { mode, onload });
	const box = view.container.querySelector("[role=region]") as HTMLElement;
	const scroll = async (top: number) => {
		box.scrollTop = top;
		box.dispatchEvent(new Event("scroll"));
		await settle();
	};
	await scroll(0);
	const button = (name: string) => queryByRole(view.container, "button", { name });
	return { ...view, onload, scroll, button };
}

describe("VirtualList page that does not arrive (#2816)", () => {
	it("calls once, and again only for a new visit to the top or the button", async () => {
		const v = await list("fail");
		expect(v.onload).toHaveBeenCalledTimes(1);
		await v.scroll(0);
		expect(v.onload).toHaveBeenCalledTimes(1);
		await v.scroll(500);
		await v.scroll(0);
		expect(v.onload).toHaveBeenCalledTimes(2);
		await click(v.button("Load older messages")!);
		await settle();
		expect(v.onload).toHaveBeenCalledTimes(3);
	});

	it("stops on a rejected promise until Retry", async () => {
		const v = await list("reject");
		await v.scroll(500);
		await v.scroll(0);
		expect(v.onload).toHaveBeenCalledTimes(1);
		expect(v.container.textContent).toContain("Couldn't load more");
		expect(await checkA11y(v.container)).toHaveNoViolations();
		await click(v.button("Retry")!);
		await settle();
		expect(v.onload).toHaveBeenCalledTimes(2);
	});

	it("chains while pages arrive at the top", async () => {
		const v = await list("grow");
		expect(v.onload).toHaveBeenCalledTimes(3);
	});
});
