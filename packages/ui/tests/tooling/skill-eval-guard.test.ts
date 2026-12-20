import { describe, expect, it } from "bun:test";
import { assertCanWrite } from "../../../../tools/skill-eval/guard.ts";

// A smoke or a trial must never overwrite a recorded evaluation: the baseline in docs/ax-eval is the number the
// next skill change is compared with.

const ok = { label: "smoke-hooks", labelGiven: true, overwrite: false, exists: false };

describe("report files", () => {
	it("writes a new report", () => {
		expect(() => assertCanWrite(ok)).not.toThrow();
	});

	it("refuses to overwrite a report that exists unless --overwrite says so", () => {
		expect(() => assertCanWrite({ ...ok, exists: true })).toThrow("already exists");
		expect(() => assertCanWrite({ ...ok, exists: true, overwrite: true })).not.toThrow();
	});

	it("refuses the label baseline unless --label baseline was given", () => {
		expect(() => assertCanWrite({ ...ok, label: "baseline", labelGiven: false })).toThrow(
			"baseline"
		);
		expect(() => assertCanWrite({ ...ok, label: "baseline", labelGiven: true })).not.toThrow();
	});

	it("refuses to overwrite the baseline even with --overwrite unless the label was given", () => {
		expect(() =>
			assertCanWrite({ ...ok, label: "baseline", labelGiven: false, exists: true, overwrite: true })
		).toThrow("baseline");
	});
});
