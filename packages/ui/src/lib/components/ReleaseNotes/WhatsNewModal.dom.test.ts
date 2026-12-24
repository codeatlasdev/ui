import { describe, expect, it, mock } from "bun:test";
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
		// The device says it saw everything: the version from the server wins, and the device's is left as it was.
		localStorage.clear();
		localStorage.setItem("ca-whats-new", "2.0");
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
		expect([localStorage.length, localStorage.getItem("ca-whats-new")]).toEqual([1, "2.0"]);
		localStorage.clear();
	});
});
