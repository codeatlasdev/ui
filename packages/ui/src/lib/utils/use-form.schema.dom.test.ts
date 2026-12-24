import { describe, expect, it } from "bun:test";
import * as v from "valibot";
import { z } from "zod";
import { useForm } from "./use-form.svelte.ts";

describe("useForm schemas (#2844)", () => {
	it("fails on a Valibot 1.x schema", () => {
		const form = useForm(
			{ email: "nope" },
			{ schema: v.object({ email: v.pipe(v.string(), v.email("Invalid email")) }) }
		);
		expect(form.validate()).toBe(false);
		expect(form.valid).toBe(false);
		expect(form.fields.email.error).toBe("Invalid email");
	});

	it("keeps a Zod form-level refinement in form.error", () => {
		const schema = z
			.object({ email: z.string(), confirm: z.string() })
			.refine((d) => d.email === d.confirm, { message: "They differ" });
		const form = useForm({ email: "a", confirm: "b" }, { schema });
		expect(form.validate()).toBe(false);
		expect(form.error).toBe("They differ");
		form.set("confirm", "a");
		expect(form.error).toBeUndefined();
		expect(form.valid).toBe(true);
	});

	it("uses the first segment of a nested path, and reads field arrays", () => {
		const form = useForm(
			{ name: "x" },
			{
				arrays: { phones: [{ number: "" }] },
				schema: z.object({
					name: z.string(),
					phones: z.array(z.object({ number: z.string().min(1, "Number required") })),
				}),
			}
		);
		expect(form.validate()).toBe(false);
		expect(form.error).toBe("Number required");
	});

	it("throws on a schema it cannot read, and on an async one", () => {
		const unknown = useForm({ a: "" }, { schema: { validate: () => true } as never });
		expect(() => unknown.validate()).toThrow(/schema/);
		const slow = useForm(
			{ a: "" },
			{ schema: z.object({ a: z.string().refine(async () => false) }) }
		);
		expect(() => slow.validate()).toThrow(/async/i);
	});
});

describe("useForm cross-field errors (#2848)", () => {
	it("clears a touched field's error when another field fixes it", () => {
		const form = useForm(
			{ password: "", confirm: "" },
			{
				schema: (d): Partial<Record<"password" | "confirm", string>> =>
					d.password === d.confirm ? {} : { confirm: "They differ" },
			}
		);
		form.set("password", "abc12345");
		form.set("confirm", "abc1234");
		form.touch("confirm");
		form.set("password", "abc1234");
		expect(form.fields.confirm.error).toBeUndefined();
		expect(form.fields.password.error).toBeUndefined();
	});
});
