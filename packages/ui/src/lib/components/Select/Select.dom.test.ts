import { beforeAll, describe, expect, it } from "bun:test";
import { autosaveState, expectNoStatus } from "../../../../tests/_helpers/dom-layer/autosave.ts";
import {
	byRole,
	checkA11y,
	click,
	render,
	until,
} from "../../../../tests/_helpers/dom-layer/render.svelte.ts";
import Select from "./Select.svelte";

// happy-dom has no popover API; the list only needs the calls to exist (placement and top layer are browser-layer facts).
beforeAll(() => {
	const proto = HTMLElement.prototype as unknown as Record<string, unknown>;
	proto.showPopover ??= () => {};
	proto.hidePopover ??= () => {};
});

const options = [
	{ value: "ask", label: "Ask" },
	{ value: "full", label: "Full bypass" },
];

const trigger = (screen: ReturnType<typeof render>) =>
	screen.container.querySelector<HTMLElement>(".ca-sel__trigger") as HTMLElement;

async function choose(screen: ReturnType<typeof render>, label: string) {
	await click(trigger(screen));
	await click(byRole(document.body, "option", { name: label }));
}

describe("Select onsave", () => {
	it("cancel puts the saved choice back with no status and no retry", async () => {
		let asked = 0;
		const screen = render(Select, {
			label: "Mode",
			options,
			value: "ask",
			onsave: async () => {
				asked++;
				return "cancel";
			},
		});
		await choose(screen, "Full bypass");
		await until(() => asked === 1);
		await until(() => trigger(screen).textContent?.includes("Ask"));
		expect(trigger(screen).textContent).not.toContain("Full bypass");
		expectNoStatus(screen);
		expect(await checkA11y(screen.container)).toHaveNoViolations();
	});

	it("cancel goes back to the last saved choice, not the first one", async () => {
		const screen = render(Select, {
			label: "Mode",
			options: [...options, { value: "plan", label: "Plan" }],
			value: "ask",
			onsave: async (v: string) => (v === "plan" ? "cancel" : true),
		});
		await choose(screen, "Full bypass");
		await until(() => screen.container.querySelector('[data-autosave="saved"]'));
		await choose(screen, "Plan");
		await until(() => trigger(screen).textContent?.includes("Full bypass"));
		expect(autosaveState(screen)).toBe("idle");
	});

	it("a refusal still keeps the choice and offers Try again", async () => {
		const screen = render(Select, {
			label: "Mode",
			options,
			value: "ask",
			onsave: async () => false,
		});
		await choose(screen, "Full bypass");
		await until(() => screen.queryByRole("button", { name: "Try again" }));
		expect(trigger(screen).textContent).toContain("Full bypass");
		expect(screen.getByRole("alert")).toBeTruthy();
	});

	it("a throw is a failure too, not a cancel", async () => {
		const screen = render(Select, {
			label: "Mode",
			options,
			value: "ask",
			onsave: async () => {
				throw new Error("offline");
			},
		});
		await choose(screen, "Full bypass");
		await until(() => screen.queryByRole("button", { name: "Try again" }));
		expect(trigger(screen).textContent).toContain("Full bypass");
	});
});

// #1904: a visible label and aria-label name the trigger the same way, the label then the value it shows.
describe("Select accessible name", () => {
	const expiry = [
		{ value: "24h", label: "24 hours" },
		{ value: "7d", label: "7 days" },
	];
	it("a visible label is followed by the value, like aria-label", async () => {
		const shown = render(Select, { label: "Expires in", value: "24h", options: expiry });
		expect(shown.getByRole("button", { name: "Expires in 24 hours" })).toBeTruthy();
		expect(await checkA11y(shown.container)).toHaveNoViolations();
		shown.unmount();
		const named = render(Select, { "aria-label": "Expires in", value: "24h", options: expiry });
		expect(named.getByRole("button", { name: "Expires in 24 hours" })).toBeTruthy();
	});

	it("a hidden label and an empty selection name it the same way", async () => {
		const hidden = render(Select, {
			label: "Expires in",
			hideLabel: true,
			value: "7d",
			options: expiry,
		});
		expect(hidden.getByRole("button", { name: "Expires in 7 days" })).toBeTruthy();
		hidden.unmount();
		const empty = render(Select, { label: "Expires in", placeholder: "Pick one", options: expiry });
		expect(empty.getByRole("button", { name: "Expires in Pick one" })).toBeTruthy();
	});
});
