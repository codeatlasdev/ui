import { describe, expect, it, vi } from "vitest";
import { render } from "vitest-browser-svelte";
import { checkA11y } from "../../../tests/a11y";
import type { ReleaseWatch } from "./release.svelte.js";
import UpdateNotice from "./UpdateNotice.svelte";

function release(over: Partial<ReleaseWatch> = {}): ReleaseWatch {
	return {
		ready: true,
		dirty: false,
		check: async () => {},
		apply: async () => "reloading",
		stop() {},
		...over,
	};
}

describe("UpdateNotice (#1112)", () => {
	it("shows nothing until a new version is waiting", async () => {
		const screen = await render(UpdateNotice, { release: release({ ready: false }) });
		expect(screen.container.querySelector(".ca-update-notice")).toBeNull();
		await screen.rerender({ release: release() });
		await expect.element(screen.getByText("A new version is available")).toBeVisible();
		expect(await checkA11y(screen.container)).toHaveNoViolations();
	});

	it("Reload applies the update", async () => {
		const apply = vi.fn().mockResolvedValue("reloading");
		const screen = await render(UpdateNotice, { release: release({ apply }) });
		await screen.getByRole("button", { name: "Reload", exact: true }).click();
		expect(apply).toHaveBeenCalledWith({ force: false });
	});

	it("with unsaved edits Reload asks first, and only the confirmation forces it", async () => {
		const apply = vi.fn(async ({ force }: { force?: boolean } = {}) =>
			force ? "reloading" : "blocked"
		);
		const screen = await render(UpdateNotice, { release: release({ dirty: true, apply }) });
		await screen.getByRole("button", { name: "Reload", exact: true }).click();
		await expect.element(screen.getByText(/unsaved changes/)).toBeVisible();
		expect(apply).toHaveBeenCalledTimes(1);
		expect(await checkA11y(screen.container)).toHaveNoViolations();
		await screen.getByRole("button", { name: "Reload anyway" }).click();
		expect(apply).toHaveBeenLastCalledWith({ force: true });
	});

	it("Not now at the confirmation goes back to the plain notice without reloading", async () => {
		const apply = vi.fn(async () => "blocked" as const);
		const screen = await render(UpdateNotice, { release: release({ apply }) });
		await screen.getByRole("button", { name: "Reload", exact: true }).click();
		await screen.getByRole("button", { name: "Not now" }).click();
		await expect.element(screen.getByText("Reload to get the latest changes.")).toBeVisible();
		expect(apply).toHaveBeenCalledTimes(1);
	});

	it("Not now hides the notice", async () => {
		const screen = await render(UpdateNotice, { release: release() });
		await screen.getByRole("button", { name: "Not now" }).click();
		expect(screen.container.querySelector(".ca-update-notice")).toBeNull();
	});
});
