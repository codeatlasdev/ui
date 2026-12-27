import { afterEach, describe, expect, it, mock, spyOn } from "bun:test";
import { noticeUnderModalInPage, observeModalBirths } from "./notice-under-modal.ts";

// happy-dom knows no `:modal` and lays nothing out: an open dialog with `data-modal` is the modal one.
const selector = (window as { __caSel?: unknown }).__caSel;
afterEach(() => {
	mock.restore();
	Object.assign(window, { __caSel: selector });
	document.body.replaceChildren();
});

function found(html: string) {
	document.body.innerHTML = html;
	Object.assign(window, { __caSel: (e: Element) => e.tagName });
	const all = document.querySelectorAll.bind(document);
	spyOn(document, "querySelectorAll").mockImplementation((q: string) =>
		all(q === "dialog:modal" ? "dialog[data-modal]" : q)
	);
	spyOn(Element.prototype, "getBoundingClientRect").mockImplementation(
		() => new DOMRect(0, 0, 200, 40)
	);
	return noticeUnderModalInPage().map((f) => f.message);
}

const dialog = "<dialog open data-modal><p>Settings</p></dialog>";

describe("notice-under-modal (#3078)", () => {
	it("reports a live region with text outside the open modal", () => {
		expect(found(`${dialog}<div role="status">Link copied</div>`)).toEqual([
			`"Link copied" is under an open dialog: dimmed and cannot be pressed; use <Toaster>`,
		]);
	});

	it("accepts a notice older than the modal, until its text changes", async () => {
		observeModalBirths();
		document.body.innerHTML = `<div role="status">Saved</div>`;
		await Promise.resolve();
		const notice = document.querySelector("[role=status]") as HTMLElement;
		document.body.insertAdjacentHTML("beforeend", dialog);
		const all = document.querySelectorAll.bind(document);
		spyOn(document, "querySelectorAll").mockImplementation((q: string) =>
			all(q === "dialog:modal" ? "dialog[data-modal]" : q)
		);
		spyOn(Element.prototype, "getBoundingClientRect").mockImplementation(
			() => new DOMRect(0, 0, 200, 40)
		);
		Object.assign(window, { __caSel: (e: Element) => e.tagName });
		await new Promise((r) => setTimeout(r, 0));
		expect(noticeUnderModalInPage()).toEqual([]);
		notice.textContent = "Sent";
		await new Promise((r) => setTimeout(r, 0));
		expect(noticeUnderModalInPage()).toHaveLength(1);
		Reflect.deleteProperty(window, "__caOlder");
	});

	it.each([
		["with no modal open", `<div role="status">Link copied</div>`],
		["inside the dialog", `<dialog open data-modal><div role="status">Saved</div></dialog>`],
		["empty", `${dialog}<div aria-live="polite"></div>`],
		["spoken only", `${dialog}<div data-ca-announcer role="status">Loaded</div>`],
		["switched off", `${dialog}<div aria-live="off">Ticker</div>`],
	])("leaves a region %s", (_, html) => {
		expect(found(html)).toEqual([]);
	});
});
