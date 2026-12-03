import { tick } from "svelte";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { userEvent } from "vitest/browser";
import { render } from "vitest-browser-svelte";
import { checkA11y } from "../../../../tests/a11y";
import { touchTarget } from "../../../../tests/touch-target";
import { readDraft, writeDraft } from "./composer.js";
import Harness from "./MessageComposer.test.svelte";

const field = (c: Element) => c.querySelector("textarea") as HTMLTextAreaElement;
const frame = () => new Promise((r) => requestAnimationFrame(() => r(null)));
const sendBtn = (c: Element) => c.querySelector(".ca-composer__btn--send") as HTMLElement;
const opts = () => Array.from(document.querySelectorAll<HTMLElement>(".ca-composer__opt"));
const listOpen = () => expect.poll(() => opts().length).toBeGreaterThan(0);

beforeEach(() => {
	localStorage.clear();
});
afterEach(() => {
	vi.useRealTimers();
	Reflect.deleteProperty(navigator, "virtualKeyboard");
});

describe("MessageComposer send keys (#666)", () => {
	it("enter: Enter sends the trimmed text and clears, Shift+Enter breaks the line", async () => {
		const onsend = vi.fn();
		const screen = await render(Harness, { props: { sendOn: "enter", onsend } });
		await userEvent.fill(field(screen.container), "  hello ");
		await userEvent.keyboard("{Shift>}{Enter}{/Shift}");
		expect(onsend).not.toHaveBeenCalled();
		expect(field(screen.container).value).toBe("  hello \n");
		await userEvent.keyboard("{Enter}");
		expect(onsend).toHaveBeenCalledWith("hello", []);
		expect(field(screen.container).value).toBe("");
	});

	it("mod-enter: Enter breaks the line, Ctrl+Enter sends", async () => {
		const onsend = vi.fn();
		const screen = await render(Harness, { props: { sendOn: "mod-enter", onsend } });
		await userEvent.fill(field(screen.container), "hi");
		await userEvent.keyboard("{Enter}");
		expect(onsend).not.toHaveBeenCalled();
		expect(field(screen.container).value).toBe("hi\n");
		await userEvent.keyboard("{Control>}{Enter}{/Control}");
		expect(onsend).toHaveBeenCalledWith("hi", []);
	});

	it("an empty message is not sent, by key or by button", async () => {
		const onsend = vi.fn();
		const screen = await render(Harness, { props: { sendOn: "enter", onsend } });
		field(screen.container).focus();
		await userEvent.keyboard("{Enter}");
		await userEvent.fill(field(screen.container), "   ");
		await userEvent.keyboard("{Enter}");
		sendBtn(screen.container).click();
		expect(onsend).not.toHaveBeenCalled();
	});

	it("Enter that confirms an IME composition does not send", async () => {
		const onsend = vi.fn();
		const screen = await render(Harness, { props: { sendOn: "enter", onsend } });
		await userEvent.fill(field(screen.container), "ni");
		const ev = new KeyboardEvent("keydown", {
			key: "Enter",
			keyCode: 229,
			isComposing: true,
			bubbles: true,
			cancelable: true,
		});
		field(screen.container).dispatchEvent(ev);
		expect(onsend).not.toHaveBeenCalled();
		expect(ev.defaultPrevented).toBe(false);
		const plain = new KeyboardEvent("keydown", {
			key: "Enter",
			keyCode: 13,
			bubbles: true,
			cancelable: true,
		});
		field(screen.container).dispatchEvent(plain);
		expect(onsend).toHaveBeenCalledTimes(1);
	});

	it("auto: Enter sends with no keyboard, breaks the line when a soft one is open", async () => {
		const onsend = vi.fn();
		const screen = await render(Harness, { props: { onsend } });
		const el = field(screen.container);
		expect(el.getAttribute("aria-keyshortcuts")).toBe("Enter");
		await userEvent.fill(el, "one");
		await userEvent.keyboard("{Enter}");
		expect(onsend).toHaveBeenCalledWith("one", []);

		Object.defineProperty(navigator, "virtualKeyboard", {
			configurable: true,
			value: { boundingRect: { height: 300 } },
		});
		el.blur();
		el.focus();
		await expect.poll(() => el.getAttribute("aria-keyshortcuts")).toBe("Control+Enter Meta+Enter");
		await userEvent.fill(el, "two");
		await userEvent.keyboard("{Enter}");
		expect(onsend).toHaveBeenCalledTimes(1);
		expect(el.value).toBe("two\n");
		await userEvent.keyboard("{Control>}{Enter}{/Control}");
		expect(onsend).toHaveBeenLastCalledWith("two", []);
	});

	it("the button sends in every mode, and says why it cannot when empty", async () => {
		const onsend = vi.fn();
		const screen = await render(Harness, { props: { sendOn: "mod-enter", onsend } });
		const b = sendBtn(screen.container);
		expect(b.getAttribute("aria-disabled")).toBe("true");
		expect(b.getAttribute("aria-label")).toBe("Write a message to send");
		expect(b.title).toBe("Write a message to send");
		await userEvent.fill(field(screen.container), "yo");
		expect(b.hasAttribute("aria-disabled")).toBe(false);
		expect(b.getAttribute("aria-label")).toBe("Send");
		b.click();
		expect(onsend).toHaveBeenCalledWith("yo", []);
		expect(await checkA11y(screen.container)).toHaveNoViolations();
	});

	it("Escape calls onescape, ArrowUp in an empty field edits the last", async () => {
		const onescape = vi.fn();
		const oneditlast = vi.fn();
		const screen = await render(Harness, { props: { onescape, oneditlast } });
		field(screen.container).focus();
		await userEvent.keyboard("{ArrowUp}");
		expect(oneditlast).toHaveBeenCalledTimes(1);
		await userEvent.fill(field(screen.container), "x");
		await userEvent.keyboard("{ArrowUp}");
		expect(oneditlast).toHaveBeenCalledTimes(1);
		await userEvent.keyboard("{Escape}");
		expect(onescape).toHaveBeenCalledTimes(1);
	});
});

describe("MessageComposer layout (#666)", () => {
	it("keeps the send button level with the bottom of the field as it grows", async () => {
		const screen = await render(Harness, { props: { sendOn: "enter" } });
		const el = field(screen.container);
		const bottom = (x: Element) => Math.round(x.getBoundingClientRect().bottom);
		const one = el.getBoundingClientRect().height;
		expect(Math.round(one)).toBeGreaterThanOrEqual(touchTarget());
		await userEvent.fill(el, "a\nb\nc\nd");
		await frame();
		expect(el.getBoundingClientRect().height).toBeGreaterThan(one + 40);
		expect(bottom(sendBtn(screen.container))).toBe(bottom(el));
		expect(Math.round(sendBtn(screen.container).getBoundingClientRect().height)).toBe(
			touchTarget()
		);
	});

	it("grows up to maxRows and then scrolls", async () => {
		const screen = await render(Harness, { props: { maxRows: 3 } });
		const el = field(screen.container);
		await userEvent.fill(el, Array.from({ length: 12 }, (_, i) => `line ${i}`).join("\n"));
		await frame();
		const lh = Number.parseFloat(getComputedStyle(el).lineHeight);
		expect(el.getBoundingClientRect().height).toBeLessThan(lh * 4 + 20);
		expect(el.scrollHeight).toBeGreaterThan(el.clientHeight);
	});

	it("a reply banner opens above without moving the field", async () => {
		const screen = await render(Harness, { props: { withReply: false } });
		const before = field(screen.container).getBoundingClientRect().bottom;
		await screen.rerender({ withReply: true });
		await frame();
		await frame();
		expect(field(screen.container).getBoundingClientRect().bottom).toBe(before);
		expect(screen.container.querySelector(".ca-reply")).not.toBeNull();
		expect(await checkA11y(screen.container)).toHaveNoViolations();
	});

	it("the typing row keeps its height while nobody types", async () => {
		const screen = await render(Harness, {});
		const row = screen.container.querySelector(".ca-typing") as HTMLElement;
		expect(row.getBoundingClientRect().height).toBeGreaterThanOrEqual(20);
		expect(row.getAttribute("role")).toBe("status");
	});
});

describe("MessageComposer counter, disabled, streaming (#666)", () => {
	it("shows n/max, stops at the limit and links the counter to the field", async () => {
		const screen = await render(Harness, { props: { maxLength: 10 } });
		const el = field(screen.container);
		await userEvent.fill(el, "hello");
		const count = screen.container.querySelector(".ca-composer__count") as HTMLElement;
		expect(count.textContent).toContain("5/10");
		expect(el.getAttribute("aria-describedby")).toBe(count.id);
		expect(el.maxLength).toBe(10);
		await userEvent.fill(el, "hello world, more");
		expect(el.value.length).toBeLessThanOrEqual(10);
		expect(await checkA11y(screen.container)).toHaveNoViolations();
	});

	it("disabled makes the field read-only, shows the reason and blocks sending", async () => {
		const onsend = vi.fn();
		const screen = await render(Harness, {
			props: { disabled: true, disabledReason: "You cannot write here", initial: "text", onsend },
		});
		const el = field(screen.container);
		expect(el.readOnly).toBe(true);
		const why = screen.getByText("You cannot write here").element();
		expect(el.getAttribute("aria-describedby")).toBe(why.id);
		el.focus();
		await userEvent.keyboard("{Enter}");
		sendBtn(screen.container).click();
		expect(onsend).not.toHaveBeenCalled();
		expect(await checkA11y(screen.container)).toHaveNoViolations();
	});

	it("streaming turns send into a touch-target stop button named Stop response", async () => {
		const onstop = vi.fn();
		const onsend = vi.fn();
		const screen = await render(Harness, {
			props: { streaming: true, onstop, onsend, initial: "typed" },
		});
		const stop = screen.getByRole("button", { name: "Stop response" });
		const r = stop.element().getBoundingClientRect();
		expect(Math.round(r.width)).toBe(touchTarget());
		expect(Math.round(r.height)).toBe(touchTarget());
		await stop.click();
		expect(onstop).toHaveBeenCalledTimes(1);
		field(screen.container).focus();
		await userEvent.keyboard("{Enter}");
		expect(onsend).not.toHaveBeenCalled();
		expect(await checkA11y(screen.container)).toHaveNoViolations();
	});
});

describe("MessageComposer typing and drafts (#666)", () => {
	it("ontyping fires at once and then at most every 8 s while typing", async () => {
		const ontyping = vi.fn();
		const screen = await render(Harness, { props: { ontyping } });
		const el = field(screen.container);
		el.focus();
		await userEvent.keyboard("abc");
		expect(ontyping).toHaveBeenCalledTimes(1);
	});

	it("a draft is saved per key after a pause, and dropped on send", async () => {
		vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
		const onsend = vi.fn();
		const screen = await render(Harness, { props: { draftKey: "c1", sendOn: "enter", onsend } });
		const el = field(screen.container);
		el.value = "half a thought";
		el.dispatchEvent(new Event("input", { bubbles: true }));
		await tick();
		expect(readDraft("c1")).toBe("");
		vi.advanceTimersByTime(450);
		expect(readDraft("c1")).toBe("half a thought");
		el.dispatchEvent(
			new KeyboardEvent("keydown", { key: "Enter", keyCode: 13, bubbles: true, cancelable: true })
		);
		await tick();
		expect(onsend).toHaveBeenCalledWith("half a thought", []);
		expect(readDraft("c1")).toBe("");
		vi.advanceTimersByTime(1000);
		expect(readDraft("c1")).toBe("");
	});

	it("restores the draft on mount", async () => {
		writeDraft("c2", "welcome back");
		const screen = await render(Harness, { props: { draftKey: "c2" } });
		await expect.poll(() => field(screen.container).value).toBe("welcome back");
	});

	it("switching the key keeps each conversation's own text", async () => {
		writeDraft("b", "text of b");
		const screen = await render(Harness, { props: { draftKey: "a" } });
		const el = field(screen.container);
		await userEvent.fill(el, "text of a");
		await screen.rerender({ draftKey: "b" });
		await expect.poll(() => el.value).toBe("text of b");
		expect(readDraft("a")).toBe("text of a");
		await screen.rerender({ draftKey: "a" });
		await expect.poll(() => el.value).toBe("text of a");
		expect(readDraft("b")).toBe("text of b");
	});

	it("an emptied field removes the draft", async () => {
		vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
		writeDraft("c3", "old");
		const screen = await render(Harness, { props: { draftKey: "c3" } });
		const el = field(screen.container);
		el.value = "";
		el.dispatchEvent(new Event("input", { bubbles: true }));
		await tick();
		vi.advanceTimersByTime(450);
		expect(localStorage.getItem("ca-ui.draft.c3")).toBeNull();
	});
});

describe("MessageComposer suggestions (#666)", () => {
	const type = async (c: Element, s: string) => {
		field(c).focus();
		await userEvent.keyboard(s);
	};

	it("opens a listbox after @, anchored at the caret, named and wired to the field", async () => {
		const screen = await render(Harness, { props: { withTriggers: true } });
		await userEvent.fill(field(screen.container), "hi ");
		await type(screen.container, "@a");
		await listOpen();
		expect(opts().map((o) => o.querySelector(".ca-composer__opt-label")?.textContent)).toEqual([
			"Ana",
			"Anderson",
		]);
		const list = document.querySelector("[role=listbox]") as HTMLElement;
		expect(list.getAttribute("aria-label")).toBe("People");
		const el = field(screen.container);
		expect(el.getAttribute("aria-controls")).toBe(list.id);
		expect(el.getAttribute("aria-activedescendant")).toBe(opts()[0].id);
		expect(opts()[0].getAttribute("aria-selected")).toBe("true");
		// Anchored at the caret: the list sits near the typed word, not at the far edge of the field.
		const box = el.getBoundingClientRect();
		const l = list.getBoundingClientRect();
		expect(l.left).toBeGreaterThanOrEqual(box.left - 1);
		expect(l.left).toBeLessThan(box.left + 120);
		expect(await checkA11y(screen.container)).toHaveNoViolations();
	});

	it("ArrowDown and ArrowUp move the highlight and wrap; focus stays in the field", async () => {
		const screen = await render(Harness, { props: { withTriggers: true } });
		await type(screen.container, "@a");
		await listOpen();
		await userEvent.keyboard("{ArrowDown}");
		expect(opts()[1].getAttribute("aria-selected")).toBe("true");
		await userEvent.keyboard("{ArrowDown}");
		expect(opts()[0].getAttribute("aria-selected")).toBe("true");
		await userEvent.keyboard("{ArrowUp}");
		expect(opts()[1].getAttribute("aria-selected")).toBe("true");
		expect(document.activeElement).toBe(field(screen.container));
		expect(field(screen.container).getAttribute("aria-activedescendant")).toBe(opts()[1].id);
	});

	it("Enter inserts the choice with a space and does not send", async () => {
		const onsend = vi.fn();
		const onselect = vi.fn();
		const screen = await render(Harness, {
			props: { withTriggers: true, sendOn: "enter", onsend, onselect },
		});
		await userEvent.fill(field(screen.container), "hey ");
		await type(screen.container, "@an");
		await listOpen();
		await userEvent.keyboard("{ArrowDown}");
		await userEvent.keyboard("{Enter}");
		expect(field(screen.container).value).toBe("hey @Anderson ");
		expect(onsend).not.toHaveBeenCalled();
		expect(onselect).toHaveBeenCalledWith(expect.objectContaining({ id: 2 }));
		await expect.poll(() => opts().length).toBe(0);
		expect(field(screen.container).selectionStart).toBe("hey @Anderson ".length);
	});

	it("Tab inserts the highlighted one", async () => {
		const screen = await render(Harness, { props: { withTriggers: true } });
		await type(screen.container, "@a");
		await listOpen();
		await userEvent.keyboard("{Tab}");
		expect(field(screen.container).value).toBe("@Ana ");
		expect(document.activeElement).toBe(field(screen.container));
	});

	it("Escape closes the list and keeps it closed until a new trigger", async () => {
		const onescape = vi.fn();
		const screen = await render(Harness, { props: { withTriggers: true, onescape } });
		await type(screen.container, "@a");
		await listOpen();
		await userEvent.keyboard("{Escape}");
		await expect.poll(() => opts().length).toBe(0);
		expect(onescape).not.toHaveBeenCalled();
		await userEvent.keyboard("n");
		await frame();
		expect(opts().length).toBe(0);
		await userEvent.keyboard(" @b");
		await listOpen();
		expect(opts()[0].textContent).toContain("Bruno");
	});

	it("a click on an option inserts it and the field keeps focus", async () => {
		const screen = await render(Harness, { props: { withTriggers: true } });
		await type(screen.container, "@b");
		await listOpen();
		opts()[0].dispatchEvent(new MouseEvent("mousedown", { bubbles: true, cancelable: true }));
		opts()[0].click();
		await expect.poll(() => field(screen.container).value).toBe("@Bruno ");
		expect(document.activeElement).toBe(field(screen.container));
	});

	it("uses the insert function for the text, and a second trigger char", async () => {
		const screen = await render(Harness, { props: { withTriggers: true } });
		await type(screen.container, ":sm");
		await listOpen();
		await userEvent.keyboard("{Enter}");
		expect(field(screen.container).value).toBe(":smile: ");
	});

	it("closes when the word is not a trigger any more, and not inside an e-mail", async () => {
		const screen = await render(Harness, { props: { withTriggers: true } });
		await type(screen.container, "@a");
		await listOpen();
		await userEvent.keyboard(" ");
		await expect.poll(() => opts().length).toBe(0);
		await userEvent.fill(field(screen.container), "me");
		await type(screen.container, "@a");
		await frame();
		await frame();
		expect(opts().length).toBe(0);
	});

	it("drops a late answer to an old query", async () => {
		const screen = await render(Harness, { props: { withTriggers: true, slow: true } });
		await type(screen.container, "@a");
		await type(screen.container, "nd");
		await listOpen();
		await expect.poll(() => opts().length).toBe(1);
		screen.component.letSlowAnswerIn();
		await frame();
		await frame();
		expect(opts().length).toBe(1);
		expect(opts()[0].textContent).toContain("Anderson");
	});

	it("moves with the caret: a list for the word the caret is in", async () => {
		const screen = await render(Harness, { props: { withTriggers: true } });
		await userEvent.fill(field(screen.container), "@bru and more");
		const el = field(screen.container);
		el.setSelectionRange(4, 4);
		el.dispatchEvent(new MouseEvent("click", { bubbles: true }));
		await listOpen();
		expect(opts()[0].textContent).toContain("Bruno");
		el.setSelectionRange(13, 13);
		el.dispatchEvent(new MouseEvent("click", { bubbles: true }));
		await expect.poll(() => opts().length).toBe(0);
	});
});

describe("MessageComposer files (#666)", () => {
	const file = (name: string, type = "image/png", size = 10) =>
		new File([new Uint8Array(size)], name, { type });
	const drop = (el: Element, files: File[]) => {
		const dt = new DataTransfer();
		for (const f of files) dt.items.add(f);
		el.dispatchEvent(
			new DragEvent("dragover", { dataTransfer: dt, bubbles: true, cancelable: true })
		);
		el.dispatchEvent(new DragEvent("drop", { dataTransfer: dt, bubbles: true, cancelable: true }));
	};
	const chips = (c: Element) => Array.from(c.querySelectorAll(".ca-attach"));

	it("a drop adds chips, with a preview for images and a remove button, and sending hands them over", async () => {
		const onsend = vi.fn();
		const screen = await render(Harness, { props: { onsend, sendOn: "enter" } });
		const root = screen.container.querySelector(".ca-composer") as HTMLElement;
		drop(root, [file("a.png"), file("b.pdf", "application/pdf", 3000)]);
		await expect.poll(() => chips(screen.container).length).toBe(2);
		expect(screen.container.querySelector(".ca-attach img")?.getAttribute("src")).toMatch(/^blob:/);
		expect(chips(screen.container)[1].textContent).toContain("2.9 KB");
		expect(await checkA11y(screen.container)).toHaveNoViolations();
		await screen.getByRole("button", { name: "Remove b.pdf" }).click();
		expect(chips(screen.container).length).toBe(1);
		expect(sendBtn(screen.container).hasAttribute("aria-disabled")).toBe(false);
		sendBtn(screen.container).click();
		expect(onsend).toHaveBeenCalledTimes(1);
		expect(onsend.mock.calls[0][0]).toBe("");
		expect((onsend.mock.calls[0][1] as File[]).map((f) => f.name)).toEqual(["a.png"]);
		await expect.poll(() => chips(screen.container).length).toBe(0);
	});

	it("a paste of an image attaches it and keeps the text paste default for plain text", async () => {
		const screen = await render(Harness, {});
		const dt = new DataTransfer();
		dt.items.add(file("shot.png"));
		const ev = new ClipboardEvent("paste", { clipboardData: dt, bubbles: true, cancelable: true });
		field(screen.container).dispatchEvent(ev);
		expect(ev.defaultPrevented).toBe(true);
		await expect.poll(() => chips(screen.container).length).toBe(1);
		const text = new ClipboardEvent("paste", {
			clipboardData: new DataTransfer(),
			bubbles: true,
			cancelable: true,
		});
		field(screen.container).dispatchEvent(text);
		expect(text.defaultPrevented).toBe(false);
	});

	it("refuses by type, size and count, reports them and announces", async () => {
		const onfilesrejected = vi.fn();
		const screen = await render(Harness, {
			props: { accept: "image/*", maxSize: 100, maxFiles: 2, onfilesrejected },
		});
		const root = screen.container.querySelector(".ca-composer") as HTMLElement;
		drop(root, [
			file("a.png"),
			file("doc.pdf", "application/pdf"),
			file("big.png", "image/png", 500),
			file("b.png"),
			file("c.png"),
		]);
		await expect.poll(() => chips(screen.container).length).toBe(2);
		expect(onfilesrejected).toHaveBeenCalledTimes(1);
		expect((onfilesrejected.mock.calls[0][0] as { reason: string }[]).map((r) => r.reason)).toEqual(
			["type", "size", "count"]
		);
		const live = document.querySelector("[data-ca-announcer=assertive]") as HTMLElement;
		await expect.poll(() => live.textContent).toContain("doc.pdf: file type not allowed");
	});

	it("the attach button opens a picker that takes the same rules", async () => {
		const screen = await render(Harness, { props: { attach: true, accept: "image/*" } });
		const input = screen.container.querySelector("input[type=file]") as HTMLInputElement;
		expect(input.accept).toBe("image/*");
		expect(input.multiple).toBe(true);
		const dt = new DataTransfer();
		dt.items.add(file("pick.png"));
		input.files = dt.files;
		input.dispatchEvent(new Event("change", { bubbles: true }));
		await expect.poll(() => chips(screen.container).length).toBe(1);
		expect(screen.getByRole("button", { name: "Attach files" }).element()).toBeTruthy();
		expect(await checkA11y(screen.container)).toHaveNoViolations();
	});

	it("revokes the preview address when the file is removed", async () => {
		const revoke = vi.spyOn(URL, "revokeObjectURL");
		const screen = await render(Harness, {});
		const dt = new DataTransfer();
		dt.items.add(file("x.png"));
		field(screen.container).dispatchEvent(
			new ClipboardEvent("paste", { clipboardData: dt, bubbles: true, cancelable: true })
		);
		await expect.poll(() => chips(screen.container).length).toBe(1);
		await screen.getByRole("button", { name: "Remove x.png" }).click();
		await expect.poll(() => revoke.mock.calls.length).toBe(1);
		revoke.mockRestore();
	});
});
