import { describe, expect, it, mock } from "bun:test";
import { createRawSnippet, flushSync } from "svelte";
import {
	checkA11y,
	click,
	press,
	render,
	until,
} from "../../../../tests/_helpers/dom-layer/render.svelte.ts";
import AccountChildren from "./AccountChildren.test.svelte";
import AccountMenu from "./AccountMenu.svelte";

const items = [
	{ label: "Help", href: "/help", shortcut: "?" },
	{ label: "Billing", onclick: mock() },
];

async function open(props: object = {}) {
	const { container } = render(AccountMenu, { name: "Ana Lima", items, layout: "sheet", ...props });
	const trigger = container.querySelector<HTMLButtonElement>(".ca-account-menu__trigger")!;
	await click(trigger);
	const panel = await until(() => document.querySelector<HTMLElement>(".ca-account-menu__panel"));
	const row = (name: string) =>
		[...panel.querySelectorAll<HTMLElement>("[data-row]")].find((r) =>
			r.textContent?.includes(name)
		)!;
	return { trigger, panel, row };
}

describe("AccountMenu panel (#2585)", () => {
	it("names the person and presence, and moves by rows with one stop per group", async () => {
		const { trigger, panel, row } = await open({
			presence: "away",
			role: "Admin",
			onSignOut: mock(),
		});
		expect(trigger.getAttribute("aria-label")).toBe("Account menu, Ana Lima, Away");
		expect(await checkA11y(document.body)).toHaveNoViolations();
		row("Billing").focus();
		await press(row("Billing"), "ArrowDown");
		expect(document.activeElement?.getAttribute("role")).toBe("radio");
		await press(document.activeElement as HTMLElement, "ArrowDown");
		expect(document.activeElement).toBe(row("Sign out"));
		await press(row("Sign out"), "Home");
		expect(panel.contains(document.activeElement)).toBe(true);
	});

	it("asks in the row, and Escape cancels before anything closes", async () => {
		const onSignOut = mock();
		const { panel, row } = await open({ onSignOut, confirmSignOut: "inline" });
		await click(row("Sign out"));
		const cancel = await until(() => panel.querySelector<HTMLElement>(".ca-account-menu__cancel"));
		await until(() => document.activeElement === cancel);
		await press(cancel, "Escape");
		await until(() => row("Sign out"));
		expect(document.querySelector("dialog")?.dataset.state).toBe("open");
		expect(onSignOut).not.toHaveBeenCalled();
	});

	it("swaps the context slot for Undo and restores it", async () => {
		const undo = mock();
		let done: (message: string, undo: () => void) => void = () => {};
		const context = createRawSnippet((args: () => { done: typeof done }) => ({
			render: () => "<button>Check in</button>",
			setup: () => {
				done = args().done;
			},
		}));
		const { panel } = await open({ context });
		done("Saved: Good", undo);
		flushSync();
		const button = await until(() => panel.querySelector<HTMLElement>(".ca-account-menu__undo"));
		expect(panel.textContent).toContain("Saved: Good");
		await click(button);
		expect(undo).toHaveBeenCalledTimes(1);
		await until(() => panel.textContent?.includes("Check in"));
	});

	it("runs a row's shortcut while open", async () => {
		const onNavigate = mock();
		const { panel } = await open({ onNavigate });
		await press(panel.querySelector<HTMLElement>("[data-row]")!, "?");
		expect(onNavigate).toHaveBeenCalledWith("/help");
	});
});

describe("AccountMenu children written for 5.2.0", () => {
	it("are drawn, reached by the arrows, picked by Enter and close the panel", async () => {
		const onpick = mock();
		const { container } = render(AccountChildren, { onpick });
		await click(container.querySelector<HTMLButtonElement>(".ca-account-menu__trigger")!);
		const rows = await until(() => {
			const found = [
				...document.querySelectorAll<HTMLElement>(".ca-account-menu__extra [role=menuitem]"),
			];
			return found.length === 2 && found[0].tabIndex === 0 ? found : undefined;
		});
		expect(await checkA11y(document.body)).toHaveNoViolations();
		const settings = [...document.querySelectorAll<HTMLElement>("[data-row]")].find((r) =>
			r.textContent?.includes("Settings")
		)!;
		settings.focus();
		await press(settings, "ArrowDown");
		expect(document.activeElement).toBe(rows[0]);
		await press(rows[0], "ArrowDown");
		await press(rows[1], "Enter");
		expect(onpick).toHaveBeenCalledWith("Switch team");
		await until(() => document.querySelector("dialog")?.dataset.state !== "open");
	});
});
