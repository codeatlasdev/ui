import { describe, expect, it, mock, spyOn } from "bun:test";
import { click, render, until } from "../../../../tests/_helpers/dom-layer/render.svelte.ts";
import WhatsNewModal from "./WhatsNewModal.svelte";

const releases = [
	{ version: "2.0", date: "2026-02-01", title: "Two" },
	{ version: "1.0", date: "2026-01-01", title: "One" },
];
const dialog = () => document.querySelector("dialog[open]");

describe("WhatsNewModal seen (#2570)", () => {
	it("stays closed when seen is the newest version, whatever storage says", async () => {
		localStorage.clear();
		render(WhatsNewModal, { releases, seen: "2.0" });
		await new Promise((resolve) => setTimeout(resolve, 0));
		expect(dialog()).toBeNull();
	});

	it("lists what is newer than seen, and closing only calls onseen", async () => {
		localStorage.clear();
		// On the prototype: happy-dom's `localStorage` is a proxy, and a spy put on it leaves it broken for the next file.
		const storage = Object.getPrototypeOf(localStorage);
		const read = spyOn(storage, "getItem");
		const write = spyOn(storage, "setItem");
		const onseen = mock((_: string) => {});
		render(WhatsNewModal, { releases, seen: "1.0", onseen });
		await until(() => dialog() !== null);
		expect(dialog()?.textContent).toContain("Two");
		expect(dialog()?.textContent).not.toContain("One");
		const ok = [...document.querySelectorAll("button")].find((b) =>
			b.textContent?.includes("Got it")
		);
		await click(ok as HTMLButtonElement);
		await until(() => onseen.mock.calls.length > 0);
		expect(onseen).toHaveBeenCalledWith("2.0");
		expect(read).not.toHaveBeenCalled();
		expect(write).not.toHaveBeenCalled();
		read.mockRestore();
		write.mockRestore();
	});
});
