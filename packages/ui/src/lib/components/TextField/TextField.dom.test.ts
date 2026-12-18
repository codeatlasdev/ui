import { describe, expect, it } from "bun:test";
import {
	checkA11y,
	fill,
	press,
	render,
	until,
} from "../../../../tests/dom-layer/render.svelte.ts";
import TextField from "./TextField.svelte";

const input = (screen: ReturnType<typeof render>) =>
	screen.getByRole("textbox", { name: "Name" }) as HTMLInputElement;
const state = (screen: ReturnType<typeof render>) =>
	screen.container.querySelector("[data-autosave]")?.getAttribute("data-autosave");

describe("TextField onsave", () => {
	it("cancel puts the saved text back with no status and no retry", async () => {
		let asked = 0;
		const screen = render(TextField, {
			label: "Name",
			value: "Ana",
			onsave: async () => {
				asked++;
				return "cancel";
			},
		});
		await fill(input(screen), "Bea");
		await press(input(screen), "Enter");
		await until(() => asked === 1);
		await until(() => input(screen).value === "Ana");
		expect(state(screen)).toBe("idle");
		expect(input(screen).getAttribute("aria-invalid")).toBeNull();
		expect(screen.queryByRole("alert")).toBeNull();
		expect(screen.queryByRole("button", { name: "Try again" })).toBeNull();
		expect(await checkA11y(screen.container)).toHaveNoViolations();
	});

	it("cancel goes back to the last saved text", async () => {
		const screen = render(TextField, {
			label: "Name",
			value: "Ana",
			onsave: async (v: string) => (v === "Cris" ? "cancel" : true),
		});
		await fill(input(screen), "Bea");
		await press(input(screen), "Enter");
		await until(() => state(screen) === "saved");
		await fill(input(screen), "Cris");
		await press(input(screen), "Enter");
		await until(() => input(screen).value === "Bea");
		expect(state(screen)).toBe("idle");
	});

	it("a refusal still keeps the text and offers Try again", async () => {
		const screen = render(TextField, { label: "Name", value: "Ana", onsave: async () => false });
		await fill(input(screen), "Bea");
		await press(input(screen), "Enter");
		await until(() => screen.queryByRole("button", { name: "Try again" }));
		expect(input(screen).value).toBe("Bea");
		expect(input(screen).getAttribute("aria-invalid")).toBe("true");
	});
});
