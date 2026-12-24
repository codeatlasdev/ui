import { describe, expect, it } from "bun:test";
import {
	checkA11y,
	click,
	press,
	render,
} from "../../../../tests/_helpers/dom-layer/render.svelte.ts";
import MoodCheckin from "./MoodCheckin.svelte";
import TeamPulse from "./TeamPulse.svelte";

const record = () => {
	const calls: [string | undefined, boolean][] = [];
	return { calls, onchange: (v: string | undefined, s: boolean) => void calls.push([v, s]) };
};

describe("MoodCheckin (#2569)", () => {
	it("one tap saves once, private by default; a second tap clears", async () => {
		const { calls, onchange } = record();
		const { container, getByRole } = render(MoodCheckin, { onchange });
		expect(await checkA11y(container)).toHaveNoViolations();
		await click(getByRole("radio", { name: "Good" }));
		expect(calls).toEqual([["good", false]]);
		expect(getByRole("radio", { name: "Good" }).getAttribute("aria-checked")).toBe("true");
		expect(await checkA11y(container)).toHaveNoViolations();
		await click(getByRole("radio", { name: "Good" }));
		expect(calls[1]).toEqual([undefined, false]);
	});

	it("arrows move and select", async () => {
		const { calls, onchange } = record();
		const { getByRole } = render(MoodCheckin, { onchange, value: "okay" });
		await press(getByRole("radio", { name: "Okay" }), "ArrowRight");
		expect(calls).toEqual([["good", false]]);
		expect(document.activeElement).toBe(getByRole("radio", { name: "Good" }));
	});

	it("a failed save puts the answer back and says so", async () => {
		const { container, getByRole } = render(MoodCheckin, {
			value: "bad",
			onchange: () => Promise.reject(new Error("x")),
		});
		await click(getByRole("radio", { name: "Great" }));
		await Promise.resolve();
		expect(getByRole("radio", { name: "Bad" }).getAttribute("aria-checked")).toBe("true");
		expect(getByRole("alert").textContent).toContain("Could not save");
		expect(await checkA11y(container)).toHaveNoViolations();
	});
});

describe("TeamPulse (#2569)", () => {
	const counts = { good: 2, great: 1 };

	it("under the threshold no per-step number or name is in the DOM", async () => {
		const { container } = render(TeamPulse, { data: { answered: 3, total: 9, counts } });
		expect(container.querySelector("ul")).toBeNull();
		expect(container.textContent).not.toMatch(/Good|Great/);
		expect(container.textContent).toContain("3 of 9 answered");
		expect(await checkA11y(container)).toHaveNoViolations();
	});

	it("never goes under three, whatever is asked", () => {
		const { container } = render(TeamPulse, {
			minAnswers: 1,
			data: { answered: 1, total: 2, counts: { bad: 1 } },
		});
		expect(container.querySelector("ul")).toBeNull();
	});

	// One step with every answer, or all but one, tells whoever is apart what each of the others said.
	for (const [people, shown, hidden] of [
		[3, { good: 1, okay: 1, bad: 1 }, [{ good: 3 }, { good: 2, bad: 1 }]],
		[5, { good: 3, bad: 2 }, [{ good: 5 }, { good: 4, bad: 1 }]],
		[6, { good: 4, bad: 2 }, [{ good: 6 }, { good: 5, bad: 1 }]],
	] as const) {
		it(`${people} people: alike answers give no distribution`, async () => {
			for (const counts of hidden) {
				const { container } = render(TeamPulse, {
					minAnswers: 3,
					data: { answered: people, total: 9, counts },
				});
				expect(container.querySelector("ul")).toBeNull();
				expect(container.textContent).not.toMatch(/Good|Bad|%/);
				expect(container.textContent).toContain("No breakdown");
				expect(await checkA11y(container)).toHaveNoViolations();
			}
			const open = render(TeamPulse, {
				minAnswers: 3,
				data: { answered: people, total: 9, counts: shown },
			});
			expect(open.container.querySelector("ul")).not.toBeNull();
		});
	}

	it("few shared answers are not shown, however many answered", () => {
		const { container } = render(TeamPulse, {
			data: { answered: 8, total: 9, counts: { good: 1, bad: 1 } },
		});
		expect(container.querySelector("ul")).toBeNull();
	});

	it("shows the distribution from the threshold", async () => {
		const { container } = render(TeamPulse, {
			data: { answered: 5, total: 9, counts: { good: 3, bad: 2 } },
		});
		expect(container.textContent).toContain("Good: 3 (60%)");
		expect(await checkA11y(container)).toHaveNoViolations();
	});

	it("loads, is empty and fails, each said", async () => {
		const loading = render(TeamPulse, {});
		expect(loading.getByRole("status").textContent).toContain("Loading");
		const empty = render(TeamPulse, { data: { answered: 0, total: 9 } });
		expect(empty.container.textContent).toContain("No answers yet");
		const failed = render(TeamPulse, { error: true, onretry: () => {} });
		expect(failed.getByRole("alert")).not.toBeNull();
		for (const s of [loading, empty, failed])
			expect(await checkA11y(s.container)).toHaveNoViolations();
	});
});
