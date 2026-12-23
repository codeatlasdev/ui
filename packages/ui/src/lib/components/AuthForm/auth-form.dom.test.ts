import { describe, expect, it, mock } from "bun:test";
import {
	checkA11y,
	click,
	fill,
	render,
	until,
} from "../../../../tests/_helpers/dom-layer/render.svelte.ts";
import { setRouter } from "../../utils/route-link.js";
import AuthForm from "./AuthForm.svelte";

const input = (name: string) => document.querySelector<HTMLInputElement>(`input[name="${name}"]`)!;
const submit = () => document.querySelector<HTMLButtonElement>('button[type="submit"]')!;

describe("AuthForm (#2496)", () => {
	it("hands over what was typed, shows the refusal on its field and focuses it", async () => {
		const seen: unknown[] = [];
		const { container } = render(AuthForm, {
			onsubmit: (values: unknown) => {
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

	it("posts, so a submit before hydration never puts the password in the URL", () => {
		const { container } = render(AuthForm, { onsubmit: () => {} });
		expect(container.querySelector("form")?.getAttribute("method")).toBe("post");
	});

	it("shows the form again when the mode leaves forgot", async () => {
		const view = render(AuthForm, { mode: "forgot", onsubmit: async () => {} });
		await fill(input("email"), "ana@example.com");
		await click(submit());
		await until(() => view.container.textContent?.includes("on its way"));
		await view.rerender({ mode: "sign-in" });
		expect(input("password")).not.toBeNull();
	});

	it("does not say the link was sent when a pending provider blocked the submit", async () => {
		let calls = 0;
		const view = render(AuthForm, {
			mode: "forgot",
			onsubmit: () => void calls++,
			providers: [{ id: "g", label: "Continue with Google", onclick: () => new Promise(() => {}) }],
		});
		await fill(input("email"), "ana@example.com");
		await click(view.getByRole("button", { name: "Continue with Google" }));
		document.querySelector("form")!.dispatchEvent(new Event("submit", { cancelable: true }));
		await new Promise((r) => setTimeout(r, 0));
		expect(calls).toBe(0);
		expect(view.container.textContent).not.toContain("on its way");
	});

	it("sends a plain click on its links to the app's router", async () => {
		const navigate = mock();
		setRouter({ navigate });
		try {
			const view = render(AuthForm, { forgotHref: "/forgot", signUpHref: "/sign-up" });
			for (const link of view.container.querySelectorAll("a")) await click(link);
			expect(navigate.mock.calls).toEqual([["/forgot"], ["/sign-up"]]);
		} finally {
			setRouter(null);
		}
	});
});
