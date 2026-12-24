import { afterEach, describe, expect, it } from "bun:test";
import { fill, render } from "../../../../tests/_helpers/dom-layer/render.svelte.ts";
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
