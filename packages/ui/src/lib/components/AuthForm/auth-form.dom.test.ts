import { describe, expect, it } from "bun:test";
import {
	checkA11y,
	click,
	fill,
	render,
	until,
} from "../../../../tests/_helpers/dom-layer/render.svelte.ts";
import AuthForm from "./AuthForm.svelte";

const input = (name: string) => document.querySelector<HTMLInputElement>(`input[name="${name}"]`)!;
const submit = () => document.querySelector<HTMLButtonElement>('button[type="submit"]')!;

describe("AuthForm (#2496)", () => {
	it("hands over what was typed, shows the refusal on its field and focuses it", async () => {
		const seen: unknown[] = [];
		const { container } = render(AuthForm, {
			onsubmit: (values) => {
				seen.push(values);
				return { error: "Wrong password", field: "password" as const };
			},
			forgotHref: "/forgot",
		});
		await fill(input("email"), "ana@example.com");
		await fill(input("password"), "secret");
		await click(submit());
		await until(() => document.activeElement === input("password"));
		expect(seen).toEqual([{ email: "ana@example.com", password: "secret", name: "" }]);
		expect(container.textContent).toContain("Wrong password");
		expect(input("password").autocomplete).toBe("current-password");
		expect(await checkA11y(container)).toHaveNoViolations();
	});

	it("does not submit a reset whose passwords differ", async () => {
		let calls = 0;
		const { container } = render(AuthForm, { mode: "reset", onsubmit: () => void calls++ });
		await fill(input("password"), "one");
		await fill(input("repeat"), "two");
		await click(submit());
		expect(calls).toBe(0);
		expect(container.textContent).toContain("do not match");
	});

	it("says the link is on its way after forgot, and runs a provider", async () => {
		let google = 0;
		const view = render(AuthForm, {
			mode: "forgot",
			onsubmit: async () => {},
			providers: [{ id: "g", label: "Continue with Google", onclick: () => google++ }],
		});
		await click(view.getByRole("button", { name: "Continue with Google" }));
		expect(google).toBe(1);
		await fill(input("email"), "ana@example.com");
		await click(submit());
		await until(() => view.container.textContent?.includes("on its way"));
		expect(await checkA11y(view.container)).toHaveNoViolations();
	});
});
