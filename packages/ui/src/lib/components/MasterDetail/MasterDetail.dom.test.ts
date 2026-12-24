import { afterEach, describe, expect, it, mock, spyOn } from "bun:test";
import { flushSync } from "svelte";
import {
	byRole,
	checkA11y,
	click,
	render,
	until,
} from "../../../../tests/_helpers/dom-layer/render.svelte.ts";
import { focusFirst } from "../../primitives/focus.js";
import { colorScheme } from "../../stores/color-scheme.svelte.ts";
import { layers } from "../../stores/layers.svelte.ts";
import Basic from "./MasterDetail.test.svelte";
import Harness from "./MasterDetailAside.test.svelte";

afterEach(() => mock.restore());

const pane = (name: "detail" | "aside") =>
	document.querySelector<HTMLDialogElement>(`dialog.ca-md__${name}`) as HTMLDialogElement;

describe("MasterDetail wide", () => {
	it("shows the detail and the aside column without taking focus (#1839)", async () => {
		// happy-dom lays nothing out: every box measures 1440 px, so list, detail and aside all fit.
		spyOn(HTMLElement.prototype, "getBoundingClientRect").mockReturnValue(
			new DOMRect(0, 0, 1440, 500)
		);
		// `show()` runs the dialog focusing steps in Chromium and WebKit (focus moves into the dialog); happy-dom
		// only sets `open`.
		const show = HTMLDialogElement.prototype.show;
		spyOn(HTMLDialogElement.prototype, "show").mockImplementation(function (
			this: HTMLDialogElement
		) {
			show.call(this);
			if (!focusFirst(this)) this.focus();
		});
		const { container } = render(Harness, { selected: "maria", asideOpen: false });
		await until(() => pane("detail").open || null);
		const opener = byRole(container, "button", { name: "Open context" });
		opener.focus();
		await click(opener);
		await until(() => pane("aside").open || null);
		expect(document.activeElement).toBe(opener);
		expect(await checkA11y(container)).toHaveNoViolations();
	});
});

describe("MasterDetail narrow", () => {
	it("the detail pane and the aside drawer open together cleanly", async () => {
		const { container } = render(Harness, { width: "390px" });
		await click(byRole(container, "button", { name: "Open maria" }));
		await until(() => layers.modalOpen || null);
		expect(document.activeElement).toBe(pane("detail"));
		await click(byRole(container, "button", { name: "Open context" }));
		await until(() => (pane("aside").dataset.state === "drawer" && pane("aside").open) || null);
		expect(document.activeElement).toBe(pane("aside"));
		// One open pane header is not a page banner: two would be duplicate landmarks.
		expect(await checkA11y(container)).toHaveNoViolations();
	});

	it("stays open, with the reader in the field, when a state someone read on focus changes", async () => {
		const read = () => void colorScheme.preference;
		document.addEventListener("focusin", read);
		const { container } = render(Harness, { width: "390px" });
		await click(byRole(container, "button", { name: "Open maria" }));
		await until(() => layers.modalOpen || null);
		const field = pane("detail").querySelector("input") as HTMLInputElement;
		field.focus();
		const was = colorScheme.preference;
		colorScheme.setPreference(was === "dark" ? "light" : "dark");
		flushSync();
		expect(document.activeElement).toBe(field);
		document.removeEventListener("focusin", read);
		colorScheme.setPreference(was);
	});

	// #1869: WebKit makes a modal <dialog> with no tabindex a Tab stop when focus is on the page, with no ring.
	it("a modal pane takes focus by script only, and an inline one is left as it was", async () => {
		const { container } = render(Harness, { width: "390px" });
		expect(pane("detail").hasAttribute("tabindex")).toBe(false);
		await click(byRole(container, "button", { name: "Open maria" }));
		await until(() => layers.modalOpen || null);
		expect(pane("detail").getAttribute("tabindex")).toBe("-1");
		await click(byRole(container, "button", { name: "Back" }));
		await until(() => !layers.modalOpen || null);
		expect(pane("detail").hasAttribute("tabindex")).toBe(false);
	});
});

describe("MasterDetail detailHeader and asideEmpty (#1813)", () => {
	it("narrow: one header row holds back, the identity and the actions", async () => {
		const { container } = render(Harness, { width: "390px", withHeader: true });
		await click(byRole(container, "button", { name: "Open maria" }));
		await until(() => layers.modalOpen || null);
		const headers = pane("detail").querySelectorAll(".ca-md__header");
		expect(headers).toHaveLength(1);
		expect(byRole(headers[0], "button", { name: "Back" })).toBeTruthy();
		expect(headers[0].querySelector("[data-testid='identity']")).not.toBeNull();
		expect(byRole(headers[0], "button", { name: "Call Maria" })).toBeTruthy();
		expect(pane("detail").querySelector(".ca-md__title")).toBeNull();
		expect(await checkA11y(container)).toHaveNoViolations();
	});

	it("wide: the same header tops the detail, without a back button", async () => {
		spyOn(HTMLElement.prototype, "getBoundingClientRect").mockReturnValue(
			new DOMRect(0, 0, 1440, 500)
		);
		render(Harness, { selected: "maria", withHeader: true });
		const header = await until(() => pane("detail").querySelector(".ca-md__header"));
		expect(header.querySelector("[data-testid='identity']")).not.toBeNull();
		expect(header.querySelector("button[aria-label='Back']")).toBeNull();
	});

	it("wide with no row: the aside column shows asideEmpty", async () => {
		spyOn(HTMLElement.prototype, "getBoundingClientRect").mockReturnValue(
			new DOMRect(0, 0, 1440, 500)
		);
		const { container } = render(Harness, { withAsideEmpty: true });
		await until(() => pane("aside").open || null);
		expect(pane("aside").querySelector("[data-testid='today']")).not.toBeNull();
		expect(container.querySelector(".ca-md__grid")?.getAttribute("data-aside")).toBe("column");
		expect(await checkA11y(container)).toHaveNoViolations();
	});
});

describe("MasterDetail layout stack (#2040)", () => {
	it("narrow: the detail follows the list in place, no layer, focus stays", async () => {
		const { container } = render(Basic, { width: "390px", layout: "stack" });
		expect(pane("detail").open).toBe(false);
		const row = byRole(container, "button", { name: "Open maria" });
		row.focus();
		await click(row);
		await until(() => pane("detail").open || null);
		expect(pane("detail").dataset.state).toBe("inline");
		expect(pane("detail").getAttribute("aria-modal")).toBe("false");
		expect(layers.modalOpen).toBe(false);
		expect(document.activeElement).toBe(row);
		expect(container.querySelectorAll("[data-testid='thread']")).toHaveLength(1);
		expect(pane("detail").querySelector("button[aria-label='Back']")).toBeNull();
		expect(await checkA11y(container)).toHaveNoViolations();
	});
});
