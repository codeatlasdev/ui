import { describe, expect, it } from "bun:test";
import {
	checkA11y,
	click,
	render,
	until,
} from "../../../../tests/_helpers/dom-layer/render.svelte.ts";
import { layers } from "../../stores/layers.svelte.ts";
import Harness from "./InstallDialog.test.svelte";

// #1829: the install steps in a dialog the app opens itself (a menu item), with an optional video or picture.
describe("InstallDialog (#1829)", () => {
	it("opens as a modal named by the catalog title, with the media above this browser's steps", async () => {
		render(Harness, {});
		await until(() => layers.modalOpen || null);
		const dialog = document.querySelector("dialog") as HTMLDialogElement;
		expect(document.getElementById(dialog.getAttribute("aria-labelledby") ?? "")?.textContent).toBe(
			"Install this app"
		);
		const media = dialog.querySelector("img");
		expect(media?.getAttribute("alt")).toBe("Adding the app from the Share menu");
		// The guide (Safari's Share sheet steps) follows the media.
		expect(media?.compareDocumentPosition(dialog.querySelector(".ca-install-guide") as Node)).toBe(
			Node.DOCUMENT_POSITION_FOLLOWING
		);
		expect(await checkA11y(document.body)).toHaveNoViolations();
	});

	it("closing it writes open back to the page; a title replaces the catalog's", async () => {
		const screen = render(Harness, { media: false });
		await until(() => layers.modalOpen || null);
		const dialog = document.querySelector("dialog") as HTMLDialogElement;
		expect(document.getElementById(dialog.getAttribute("aria-labelledby") ?? "")?.textContent).toBe(
			"Get the app"
		);
		expect(dialog.querySelector("img")).toBeNull();
		await click(dialog.querySelector(".ca-layer-close") as HTMLElement);
		expect(await until(() => (screen.getByText("false") ? "closed" : null))).toBe("closed");
	});
});
