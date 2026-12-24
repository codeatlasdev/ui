import { describe, expect, it } from "bun:test";
import { flushSync, tick } from "svelte";
import { fill, render } from "../../../tests/_helpers/dom-layer/render.svelte.ts";
import type { useForm } from "../utils/use-form.svelte.ts";
import Harness from "./use-form-errors.test.svelte";

const TAKEN = "This email is already in use.";

async function refused() {
	const view = render(Harness);
	const form = view.exports.form as ReturnType<typeof useForm<"name" | "email">>;
	form.setErrors({ email: TAKEN });
	await tick();
	flushSync();
	return { ...view, form, email: view.getByRole("textbox", { name: "email" }) as HTMLInputElement };
}

describe("useForm setErrors (#2803)", () => {
	it("shows the error on its field and focuses that field", async () => {
		const { email, form } = await refused();
		expect(email.getAttribute("aria-invalid")).toBe("true");
		expect(document.body.textContent).toContain(TAKEN);
		expect(document.activeElement).toBe(email);
		expect(form.fields.name.error).toBeUndefined();
	});

	it("keeps it when the field is only left", async () => {
		const { email, form } = await refused();
		email.blur();
		expect(form.fields.email.error).toBe(TAKEN);
	});

	it("clears it on an edit, and validate does not bring it back", async () => {
		const { email, form } = await refused();
		await fill(email, "bia@example.com");
		expect(form.fields.email.error).toBeUndefined();
		expect(form.validate()).toBe(true);
		expect(form.fields.email.error).toBeUndefined();
	});
});
