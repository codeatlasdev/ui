import { afterEach, describe, expect, it } from "bun:test";
import { flushSync } from "svelte";
import { click, fill, render } from "../../../tests/_helpers/dom-layer/render.svelte.ts";
import type { StepForm, StepFormOptions } from "./step-form.svelte.ts";
import Harness from "./step-wizard.test.svelte";

afterEach(() => localStorage.clear());

function setup(extra: Partial<StepFormOptions> = {}) {
	const sent: Record<string, unknown>[] = [];
	const options: StepFormOptions = {
		steps: [
			{ id: "type", label: "Type", kind: "text" },
			{ id: "detail", label: "Detail", kind: "text", when: (v) => v.type === "other" },
			{ id: "why", label: "Why", kind: "text", required: false, when: (v) => v.detail === "x" },
			{ id: "note", label: "Note", kind: "text", required: false },
		],
		onsubmit: (values) => void sent.push(values),
		...extra,
	};
	const screen = render(Harness, { options });
	const form = screen.exports.form as StepForm;
	const press = async (name: string) => {
		await click(screen.getByRole("button", { name, exact: true }));
	};
	const answer = async (text: string) => {
		await fill(screen.container.querySelector<HTMLInputElement>(".ca-step-wizard__input")!, text);
		await press("Continue");
	};
	const progress = () => screen.container.querySelector(".ca-step-wizard__progress")?.textContent;
	return { screen, form, press, answer, progress, sent };
}

describe("createStepForm: conditional steps (#2365)", () => {
	it("an answer adds the step and the total follows it", async () => {
		const { form, answer, progress } = setup();
		expect(progress()).toBe("Question 1 of 2");
		await answer("other");
		expect(form.current?.id).toBe("detail");
		expect(progress()).toBe("Question 2 of 3");
	});

	it("a hidden required step blocks nothing and is neither reviewed nor sent", async () => {
		const { screen, form, answer, press, sent } = setup();
		await answer("plain");
		await answer("");
		expect(form.isReviewing).toBe(true);
		expect(screen.container.querySelectorAll(".ca-step-wizard__row")).toHaveLength(2);
		await press("Send");
		expect(sent).toEqual([{ type: "plain", detail: "", why: "", note: "" }]);
	});

	it("a step hidden again keeps its answer for later, but does not send it or what it opened", async () => {
		const { form, answer, press, sent } = setup();
		await answer("other");
		await answer("x");
		await answer("because");
		await answer("");
		form.goTo(0);
		flushSync();
		await answer("plain");
		expect(form.isReviewing).toBe(true);
		expect(form.steps.map((s) => s.id)).toEqual(["type", "note"]);
		expect(form.values.detail).toBe("x");
		await press("Send");
		expect(sent).toEqual([{ type: "plain", detail: "", why: "", note: "" }]);
		form.goTo(0);
		flushSync();
		await answer("other");
		expect(form.values.why).toBe("because");
	});

	it("a step added from the review is asked before going back to it", async () => {
		const { form, answer } = setup();
		await answer("plain");
		await answer("");
		form.goTo(0);
		flushSync();
		await answer("other");
		expect(form.current?.id).toBe("detail");
		await answer("y");
		expect(form.isReviewing).toBe(true);
	});

	it("a draft saved on a conditional step reopens on it", async () => {
		const persist = { key: "when" };
		const first = setup({ persist });
		await first.answer("other");
		await fill(
			first.screen.container.querySelector<HTMLInputElement>(".ca-step-wizard__input")!,
			"half"
		);
		first.screen.unmount();
		const again = setup({ persist });
		expect(again.form.current?.id).toBe("detail");
		expect(again.form.values.detail).toBe("half");
		expect(again.progress()).toBe("Question 2 of 3");
	});
});
