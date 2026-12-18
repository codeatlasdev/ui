import { beforeAll, describe, expect, it } from "bun:test";
import {
	byRole,
	checkA11y,
	click,
	render,
	until,
} from "../../../../tests/dom-layer/render.svelte.ts";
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
		expect(screen.container.querySelector("[data-autosave]")?.getAttribute("data-autosave")).toBe(
			"idle"
		);
		expect(screen.queryByRole("alert")).toBeNull();
		expect(screen.queryByRole("button", { name: "Try again" })).toBeNull();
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
		expect(screen.container.querySelector("[data-autosave]")?.getAttribute("data-autosave")).toBe(
			"idle"
		);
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
