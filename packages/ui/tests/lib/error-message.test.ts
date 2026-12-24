import { describe, expect, it } from "bun:test";
import { z } from "zod";
import { errorMessage } from "../../src/lib/utils/error-message.ts";

const issues = [{ message: "Name is required" }, { message: "Email is invalid" }];

describe("errorMessage (#2735)", () => {
	it("shows the schema messages of an RPC error, not its generic one", () => {
		const error = Object.assign(new Error("Input validation failed"), { data: { issues } });
		expect(errorMessage(error)).toBe("Name is required; Email is invalid");
		expect(errorMessage(z.string().min(2, "Too short").safeParse("a").error)).toBe("Too short");
	});

	it("falls back to the message when the issues are absent or malformed", () => {
		for (const data of [undefined, { issues: [] }, { issues: [{ message: 1 }, issues[0]] }])
			expect(errorMessage(Object.assign(new Error("Failed"), { data }))).toBe("Failed");
	});

	it("takes anything thrown", () => {
		expect(errorMessage("offline")).toBe("offline");
		expect(errorMessage(null)).toBe("null");
		expect(errorMessage(503)).toBe("503");
	});
});
