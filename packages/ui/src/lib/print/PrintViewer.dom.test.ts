import { afterEach, describe, expect, it } from "bun:test";
import {
	byRole,
	checkA11y,
	click,
	press,
	render,
	until,
} from "../../../tests/_helpers/dom-layer/render.svelte.ts";
import PrintViewer from "./PrintViewer.test.svelte";

const realPrint = window.print;
afterEach(() => {
	window.print = realPrint;
});

function mount(props: Record<string, unknown> = {}) {
	const calls = { count: 0 };
	window.print = () => void calls.count++;
	const screen = render(PrintViewer, props);
	const dialog = () => document.querySelector<HTMLDialogElement>("dialog.ca-print-viewer");
	return { ...screen, calls, dialog };
}

describe("PrintViewer (#2346)", () => {
	// Its print sheet hides every other child of `body`: that only works while the dialog is one.
	it("shows the panel and the document in a dialog that is a child of body", async () => {
		const { dialog } = mount();
		await until(() => dialog() ?? undefined);
		expect(dialog()!.parentElement).toBe(document.body);
		expect(dialog()!.textContent).toContain("Order 1");
		expect(byRole(document.body, "checkbox", { name: "Show totals" })).toBeDefined();
		expect(await checkA11y(document.body)).toHaveNoViolations();
	});

	it("renders nothing closed", async () => {
		const { dialog, container } = mount({ open: false });
		expect(dialog()).toBeNull();
		expect(await checkA11y(container)).toHaveNoViolations();
	});

	it("prints from the button and with Mod+Enter", async () => {
		const { dialog, calls } = mount();
		await until(() => dialog() ?? undefined);
		await click(byRole(document.body, "button", { name: "Print" }));
		await press(dialog()!, "Enter", { ctrlKey: true });
		await press(dialog()!, "Enter", { metaKey: true });
		await press(dialog()!, "Enter");
		expect(calls.count).toBe(3);
	});

	it("does not print before it is ready", async () => {
		const { dialog, calls } = mount({ ready: false });
		await until(() => dialog() ?? undefined);
		const button = byRole(document.body, "button", { name: "Print" }) as HTMLButtonElement;
		expect(button.disabled).toBe(true);
		await press(dialog()!, "Enter", { ctrlKey: true });
		expect(calls.count).toBe(0);
		expect(await checkA11y(document.body)).toHaveNoViolations();
	});
});
