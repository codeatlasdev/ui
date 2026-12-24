import { afterEach, describe, expect, it } from "bun:test";
import { fill, render } from "../../../../tests/_helpers/dom-layer/render.svelte.ts";
import type { StepForm } from "../../forms/step-form.svelte.ts";
import Harness from "../../forms/step-list-hooks.test.svelte";
import { SESSION_KEY } from "../../state/seed-keys.ts";
import { endSession, startSession } from "../../state/seed.svelte.ts";
import MessageComposer from "./MessageComposer.svelte";
import { clearDrafts, readDraft, writeDraft } from "./composer.js";

const open = () => {
	const screen = render(MessageComposer, { draftKey: "room" } as never);
	return { ...screen, field: screen.container.querySelector("textarea") as HTMLTextAreaElement };
};

describe("drafts at sign-out", () => {
	afterEach(() => {
		endSession(); // and takes `data-ca-seeded` off the shared <html>
		localStorage.clear();
	});

	it.each([
		["clearDrafts()", clearDrafts],
		["endSession()", endSession],
	])("%s: leaving the page does not write the draft back", async (_, signOut) => {
		const s = open();
		await fill(s.field, "ana's words");
		signOut();
		s.unmount();
		expect(readDraft("room")).toBe("");
	});

	/** `endSession()` run by another tab: this one only sees the storage change. */
	const signOutElsewhere = () => {
		localStorage.removeItem(SESSION_KEY);
		localStorage.removeItem("ca-ui.draft.room");
		localStorage.removeItem("ca-step-form::signup");
	};

	it("does not write the draft back after a sign-out in another tab", async () => {
		startSession("ana");
		const s = open();
		await fill(s.field, "ana's words");
		signOutElsewhere();
		s.unmount();
		expect(readDraft("room")).toBe("");
	});

	it("does not write a step-form draft back after a sign-out in another tab", () => {
		startSession("ana");
		const { exports } = render(Harness, {
			options: {
				persist: { key: "signup" },
				steps: [
					{ id: "name", kind: "text", label: "Name" },
					{ id: "city", kind: "text", label: "City" },
				],
				onsubmit: () => {},
			},
		} as never);
		const form = exports.form as StepForm;
		form.setValue("name", "Ana");
		expect(localStorage.getItem("ca-step-form::signup")).toContain("Ana");
		signOutElsewhere();
		form.goTo(1);
		expect(localStorage.getItem("ca-step-form::signup")).toBeNull();
	});

	it("keeps what is typed after a clear", async () => {
		const s = open();
		await fill(s.field, "one");
		clearDrafts();
		await fill(s.field, "two");
		s.unmount();
		expect(readDraft("room")).toBe("two");
	});

	it("endSession() and another person's sign-in clear chat and step-form drafts", () => {
		for (const leave of [endSession, () => startSession("bia")]) {
			startSession("ana");
			writeDraft("room", "hi");
			localStorage.setItem("ca-step-form:ana:signup", "{}");
			leave();
			expect([readDraft("room"), localStorage.getItem("ca-step-form:ana:signup")]).toEqual([
				"",
				null,
			]);
		}
	});
});
