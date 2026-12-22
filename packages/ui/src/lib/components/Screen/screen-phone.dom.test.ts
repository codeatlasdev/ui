import { afterEach, beforeEach, describe, expect, it, mock } from "bun:test";
import { stubPopoverApi } from "../../../../tests/_helpers/dom-layer/popover.ts";
import {
	byRole,
	checkA11y,
	click,
	queryByRole,
	render,
	until,
} from "../../../../tests/_helpers/dom-layer/render.svelte.ts";
import Harness from "./ScreenInShell.test.svelte";

stubPopoverApi();

const happy = (
	window as unknown as { happyDOM: { setViewport(v: { width: number; height: number }): void } }
).happyDOM;
const initial = { width: window.innerWidth, height: window.innerHeight };
const at = (width: number) => happy.setViewport({ width, height: 800 });
beforeEach(() => at(390));
afterEach(() => happy.setViewport(initial));

const bar = (root: HTMLElement) => root.querySelector<HTMLElement>(".ca-mobile-header")!;
const header = (root: HTMLElement) => root.querySelector<HTMLElement>(".ca-page-shell__header")!;
const bottom = (root: HTMLElement) => root.querySelector<HTMLElement>(".ca-sticky-actions")!;
const EXPORT = { id: "export", label: "Export", icon: true };

describe("a screen's actions on a phone, inside a shell (#2419)", () => {
	it("a secondary with an icon is an icon button in the shell's bar", async () => {
		const onrun = mock();
		let told: object[] = [];
		const { container } = render(Harness, {
			secondary: [EXPORT],
			onrun,
			ondecisions: (d: object[]) => (told = d),
		});
		const button = await until(() => queryByRole(bar(container), "button", { name: "Export" }));
		expect(button.textContent?.trim()).toBe("");
		expect(queryByRole(header(container), "button", { name: "Export" })).toBeNull();
		await click(button);
		expect(onrun).toHaveBeenCalledWith("export");
		expect(told).toContainEqual({ action: "export", placement: "bar", reason: "narrow-viewport" });
		// Without the shell's CSS both of its navigations show at once: the bar is what changed.
		expect(await checkA11y(bar(container))).toHaveNoViolations();
	});

	it("one with no icon and the destructive ones wait in the bar's menu", async () => {
		const { container } = render(Harness, {
			secondary: [{ id: "archive", label: "Archive" }],
			destructive: [{ id: "delete", label: "Delete" }],
		});
		await click(await until(() => queryByRole(bar(container), "button", { name: "More actions" })));
		const items = [...document.querySelectorAll('[role="menuitem"]')].map((e) =>
			e.textContent?.trim()
		);
		expect(items).toEqual(["Archive", "Delete"]);
	});

	it("Cancel stays beside Save: a form's answers are not split", async () => {
		const { container } = render(Harness, {
			kind: "form",
			secondary: [{ id: "cancel", label: "Cancel" }],
		});
		await until(() => queryByRole(bottom(container), "button", { name: "Cancel" }));
		expect(byRole(bottom(container), "button", { name: "New deal" })).toBeDefined();
		expect(queryByRole(bar(container), "button", { name: "More actions" })).toBeNull();
	});

	it("says why a disabled one is disabled", async () => {
		const { container } = render(Harness, {
			secondary: [{ ...EXPORT, disabled: true, disabledReason: "Nothing to export yet" }],
		});
		const button = await until(() => queryByRole(bar(container), "button", { name: "Export" }));
		const why = document.getElementById(button.getAttribute("aria-describedby") ?? "");
		expect(why?.textContent).toBe("Nothing to export yet");
	});

	it("on a desktop, and with no shell around it, they stay in the page's header", async () => {
		at(1200);
		const wide = render(Harness, { secondary: [EXPORT] }).container;
		await until(() => queryByRole(header(wide), "button", { name: "Export" }));
		expect(queryByRole(bar(wide), "button", { name: "Export" })).toBeNull();
		at(390);
		const alone = render(Harness, { secondary: [EXPORT], shell: false }).container;
		await until(() => queryByRole(header(alone), "button", { name: "Export" }));
	});
});

describe("PageShell barActions (#2419)", () => {
	it("replaces the header's actions in the bar and leaves with the page", async () => {
		const { container, rerender } = render(Harness, { page: "page-shell" });
		await until(() => queryByRole(bar(container), "button", { name: "Export" }));
		expect(queryByRole(container, "button", { name: "Export deals" })).toBeNull();
		await rerender({ page: "none" });
		expect(queryByRole(bar(container), "button", { name: "Export" })).toBeNull();
	});

	it("goes back to the header while the shell shows no bar", async () => {
		const { container, rerender } = render(Harness, { page: "page-shell" });
		await until(() => queryByRole(bar(container), "button", { name: "Export" }));
		await rerender({ fullscreen: true });
		await until(() => queryByRole(header(container), "button", { name: "Export deals" }));
		await rerender({ fullscreen: false });
		await until(() => queryByRole(bar(container), "button", { name: "Export" }));
		expect(queryByRole(container, "button", { name: "Export deals" })).toBeNull();
	});
});
