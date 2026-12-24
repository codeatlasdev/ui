import { describe, expect, it } from "bun:test";
import {
	checkA11y,
	click,
	render,
	until,
} from "../../../tests/_helpers/dom-layer/render.svelte.ts";
import UpdateNotice from "./UpdateNotice.svelte";
import { releaseWatch } from "./release.svelte.js";

const dialog = () => document.body.querySelector<HTMLDialogElement>("dialog");

describe("releaseWatch: a required update (#2600)", () => {
	it("blocks with a dialog that cannot be dismissed, after the grace period", async () => {
		let reloads = 0;
		const release = releaseWatch({
			poll: () => "required" as const,
			graceMs: 30,
			reload: () => reloads++,
			recoverChunks: false,
		});
		render(UpdateNotice, { release });
		await until(() => release.ready);
		expect(release.required).toBe(false);
		expect(dialog()).toBeNull();
		await until(dialog);
		expect(release.required).toBe(true);
		dialog()!.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
		// What a browser does on the second Escape: it closes the dialog without asking.
		dialog()!.close();
		await until(() => dialog()?.open);
		expect(dialog()!.querySelectorAll("button")).toHaveLength(1);
		expect(await checkA11y(document.body)).toHaveNoViolations();
		await click(dialog()!.querySelector("button")!);
		await until(() => reloads === 1);
		release.stop();
	});

	it("stays a banner for an ordinary update", async () => {
		const release = releaseWatch({ poll: () => true, graceMs: 0, recoverChunks: false });
		const { container } = render(UpdateNotice, { release });
		await until(() => release.ready);
		await new Promise((resolve) => setTimeout(resolve, 0));
		expect(release.required).toBe(false);
		expect(dialog()).toBeNull();
		expect(container.querySelector("[role=status]")).not.toBeNull();
		release.stop();
	});
});

describe("releaseWatch: a required update over unsaved work (#2594)", () => {
	it("steps aside so the form can be saved, and blocks again once it is", async () => {
		let reloads = 0;
		const form = document.body.appendChild(document.createElement("form"));
		form.innerHTML = `<input name="a">`;
		const release = releaseWatch({
			poll: () => "required" as const,
			graceMs: 0,
			reload: () => reloads++,
			recoverChunks: false,
		});
		form.firstElementChild!.dispatchEvent(new Event("input", { bubbles: true }));
		render(UpdateNotice, { release });
		await until(dialog);
		await click(dialog()!.querySelector("button")!);
		await until(() => !dialog());
		expect(reloads).toBe(0);
		expect(document.body.textContent).toContain("You have unsaved changes");
		// Still says why it is required, not just that a version exists.
		expect(document.body.textContent).toContain("This version no longer works");
		form.dispatchEvent(new Event("submit", { bubbles: true }));
		await until(dialog);
		release.stop();
		form.remove();
	});
});
