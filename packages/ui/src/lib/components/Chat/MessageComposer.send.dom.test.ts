import { afterEach, describe, expect, it } from "bun:test";
import { createRawSnippet, tick } from "svelte";
import {
	checkA11y,
	click,
	fill,
	press,
	render,
} from "../../../../tests/_helpers/dom-layer/render.svelte.ts";
import MessageComposer from "./MessageComposer.svelte";
import { clearDrafts, readDraft, writeDraft } from "./composer.js";

// #2334: a failed send never loses the text, the files or the draft.
const file = new File(["x"], "a.txt", { type: "text/plain" });
const deferred = () => {
	let resolve!: (v?: unknown) => void;
	let reject!: (e: Error) => void;
	const promise = new Promise<unknown>((a, b) => {
		resolve = a;
		reject = b;
	});
	return { promise, resolve, reject };
};
const settle = async () => {
	await Promise.resolve();
	await Promise.resolve();
	await tick();
};

function setup(props: Record<string, unknown>) {
	const screen = render(MessageComposer, props as never);
	const c = screen.container;
	const field = c.querySelector("textarea") as HTMLTextAreaElement;
	const chips = () => c.querySelectorAll(".ca-composer__strip > *").length;
	const enter = () => press(field, "Enter");
	return { ...screen, field, chips, enter };
}

describe("MessageComposer async send (#2334)", () => {
	afterEach(() => clearDrafts());

	it("keeps text, files and draft when the send rejects or says false", async () => {
		writeDraft("k1", "hello");
		for (const outcome of ["reject", "resolveFalse", "false"]) {
			const d = deferred();
			const s = setup({
				draftKey: "k1",
				files: [file],
				onsend: () => (outcome === "false" ? false : d.promise),
			});
			await s.enter();
			if (outcome === "reject") d.reject(new Error("offline"));
			else d.resolve(false);
			await settle();
			expect([s.field.value, s.chips(), readDraft("k1")], outcome).toEqual(["hello", 1, "hello"]);
			s.unmount();
		}
	});

	it("sends once while pending, then clears on success", async () => {
		const d = deferred();
		let calls = 0;
		const s = setup({ draftKey: "k2", files: [file], onsend: () => (calls++, d.promise) });
		await fill(s.field, "hello");
		await s.enter();
		await s.enter();
		const button = s.container.querySelector(".ca-composer__btn--send") as HTMLElement;
		await click(button);
		expect(calls).toBe(1);
		expect([s.field.value, s.chips()]).toEqual(["hello", 1]);
		expect(button.getAttribute("aria-disabled")).toBe("true");
		expect(await checkA11y(s.container)).toHaveNoViolations();
		d.resolve();
		await settle();
		expect([s.field.value, s.chips(), readDraft("k2")]).toEqual(["", 0, ""]);
	});

	it("keeps what was typed while the send was pending", async () => {
		const d = deferred();
		const s = setup({ onsend: () => d.promise });
		await fill(s.field, "first");
		await s.enter();
		await fill(s.field, "first and more");
		d.resolve();
		await settle();
		expect(s.field.value).toBe("and more");
	});

	it("a conversation switch keeps each conversation's own text and draft", async () => {
		writeDraft("b", "other");
		for (const ok of [true, false]) {
			const d = deferred();
			writeDraft("a", "mine");
			const s = setup({ draftKey: "a", onsend: () => d.promise });
			await s.enter();
			await s.rerender({ draftKey: "b" });
			d.resolve(ok);
			await settle();
			expect([s.field.value, readDraft("a")]).toEqual(["other", ok ? "" : "mine"]);
			s.unmount();
		}
	});

	it("a synchronous handler clears at once, whatever it returns", async () => {
		const sent: string[] = [];
		const s = setup({ onsend: (t: string) => sent.push(t) });
		await fill(s.field, "hi");
		await s.enter();
		expect([sent, s.field.value]).toEqual([["hi"], ""]);
	});

	it("a footer replaces the send button, on a row under the field", async () => {
		let api: { canSend: boolean; send: () => void } | undefined;
		const footer = createRawSnippet((args: () => { canSend: boolean; send: () => void }) => {
			return {
				render: () => `<button type="button" data-publish>Publish</button>`,
				setup: (el) => {
					api = args();
					el.addEventListener("click", () => args().send());
				},
			};
		});
		const sent: string[] = [];
		const s = setup({ footer, onsend: (t: string) => void sent.push(t) });
		const row = s.container.querySelector(".ca-composer__row") as HTMLElement;
		expect(row.querySelectorAll("button").length).toBe(0);
		expect(s.container.querySelector(".ca-composer__footer [data-publish]")).not.toBeNull();
		expect(s.container.querySelector(".ca-composer__btn--send")).toBeNull();
		expect(api?.canSend).toBe(false);
		await fill(s.field, "post");
		await click(s.container.querySelector("[data-publish]") as HTMLElement);
		expect([sent, s.field.value]).toEqual([["post"], ""]);
		expect(await checkA11y(s.container)).toHaveNoViolations();
	});
});
