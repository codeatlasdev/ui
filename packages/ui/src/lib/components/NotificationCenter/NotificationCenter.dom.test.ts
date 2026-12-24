import { afterAll, beforeAll, describe, expect, it, mock } from "bun:test";
import { checkA11y, click, render } from "../../../../tests/_helpers/dom-layer/render.svelte.ts";
import NotificationCenter from "./NotificationCenter.svelte";

// happy-dom has no Popover API.
const proto = HTMLElement.prototype as { showPopover?: () => void };
beforeAll(() => {
	proto.showPopover = () => {};
});
afterAll(() => {
	delete proto.showPopover;
});

const open = (props: Record<string, unknown>) => {
	render(NotificationCenter, { open: true, ...props });
	return document.body;
};
const rows = [{ id: "a", title: "Ana replied" }];

describe("NotificationCenter loading and error (#2566)", () => {
	it("loading keeps loaded rows, wins over error and hides the empty text", () => {
		const body = open({ loading: true, error: {}, notifications: rows });
		expect(body.textContent).toContain("Loading notifications...");
		expect(body.textContent).toContain("Ana replied");
		expect(body.querySelector('[role="alert"]')).toBeNull();
	});

	it("a failed load is an alert with a retry button and no empty text", async () => {
		const onRetry = mock(() => {});
		const body = open({ error: { onRetry } });
		const alert = body.querySelector('[role="alert"]') as HTMLElement;
		expect(alert.textContent).toContain("Could not load notifications");
		expect(body.querySelector(".ca-notif-center__empty")).toBeNull();
		await click(alert.querySelector("button") as HTMLButtonElement);
		expect(onRetry).toHaveBeenCalledTimes(1);
		expect(await checkA11y(body)).toHaveNoViolations();
	});
});
