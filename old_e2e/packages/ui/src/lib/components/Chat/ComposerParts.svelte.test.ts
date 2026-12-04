import { describe, expect, it, vi } from "vitest";
import { render } from "vitest-browser-svelte";
import { checkA11y } from "../../../../tests/a11y";
import Harness from "./ComposerParts.test.svelte";

describe("ComposerReply (#666)", () => {
	it("names whom it answers, previews the message and closes", async () => {
		const onclose = vi.fn();
		const screen = await render(Harness, { props: { onclose } });
		const group = screen.getByRole("group", { name: "Replying to Ana" });
		await expect.element(group).toBeVisible();
		await expect.element(screen.getByText("See the logs")).toBeVisible();
		await screen.getByRole("button", { name: "Cancel reply" }).click();
		expect(onclose).toHaveBeenCalledTimes(1);
		expect(await checkA11y(screen.container)).toHaveNoViolations();
	});

	it("has no close button without onclose", async () => {
		const screen = await render(Harness, {});
		expect(screen.container.querySelector(".ca-reply__close")).toBeNull();
	});
});

describe("ComposerAttachment (#666)", () => {
	it("shows the name and size, and removes", async () => {
		const onremove = vi.fn();
		const screen = await render(Harness, { props: { onremove } });
		expect(screen.container.querySelector(".ca-attach__name")?.textContent).toBe("plan.pdf");
		expect(screen.container.querySelector(".ca-attach__sub")?.textContent).toBe("47.1 KB");
		await screen.getByRole("button", { name: "Remove plan.pdf" }).click();
		expect(onremove).toHaveBeenCalledTimes(1);
	});

	it("shows upload progress as a progressbar until it is done", async () => {
		const screen = await render(Harness, { props: { progress: 0.4 } });
		const bar = screen.getByRole("progressbar", { name: "Uploading, 40%" });
		expect(bar.element().getAttribute("aria-valuenow")).toBe("40");
		expect(await checkA11y(screen.container)).toHaveNoViolations();
		await screen.rerender({ progress: 1 });
		expect(screen.container.querySelector("[role=progressbar]")).toBeNull();
	});

	it("shows an error in place of the size", async () => {
		const screen = await render(Harness, { props: { error: "Upload failed", progress: 0.4 } });
		expect(screen.container.querySelector(".ca-attach__sub--error")?.textContent).toContain(
			"Upload failed"
		);
		expect(screen.container.querySelector("[role=progressbar]")).toBeNull();
		expect(await checkA11y(screen.container)).toHaveNoViolations();
	});
});
