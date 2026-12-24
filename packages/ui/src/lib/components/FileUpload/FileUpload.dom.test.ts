import { describe, expect, it, mock } from "bun:test";
import { flushSync } from "svelte";
import { checkA11y, render } from "../../../../tests/_helpers/dom-layer/render.svelte.ts";
import FileUpload from "./FileUpload.svelte";

const pickInto = (input: HTMLInputElement, files: File[]) => {
	Object.defineProperty(input, "files", { value: files, configurable: true });
	input.dispatchEvent(new Event("change", { bubbles: true }));
	flushSync();
};

// #1890: "Change photo" is the app's own button; the picker keeps the library's rules and messages but draws nothing.
describe("FileUpload variant=trigger", () => {
	it("draws no zone and no label, and open() opens the picker", async () => {
		const screen = render(FileUpload, { variant: "trigger", label: "Profile photo" } as never);
		expect(screen.container.querySelector(".ca-file-upload__zone")).toBeNull();
		expect(screen.container.textContent?.trim()).toBe("");
		const input = screen.container.querySelector("input[type=file]") as HTMLInputElement;
		const clicked = mock();
		input.addEventListener("click", clicked);
		(screen.exports.open as () => void)();
		expect(clicked).toHaveBeenCalledTimes(1);
		expect(await checkA11y(screen.container)).toHaveNoViolations();
	});

	it("refuses a file over maxSize with its message", async () => {
		const onreject = mock();
		const onchange = mock();
		const screen = render(FileUpload, {
			variant: "trigger",
			list: false,
			accept: "image/*",
			maxSize: 10,
			onreject,
			onchange,
		} as never);
		const input = screen.container.querySelector("input[type=file]") as HTMLInputElement;
		pickInto(input, [new File(["x".repeat(20)], "big.png", { type: "image/png" })]);
		expect(onreject).toHaveBeenCalledTimes(1);
		expect(onreject.mock.calls[0][0][0].reason).toBe("size");
		expect(onchange.mock.calls[0][0]).toEqual([]);
		expect(screen.container.textContent).toContain("big.png");
		expect(await checkA11y(screen.container)).toHaveNoViolations();
	});
});

describe("FileUpload: an uploaded url from an API", () => {
	const link = (url: string) =>
		render(FileUpload, {
			multiple: true,
			upload: async () => ({}),
			value: [{ name: "a.pdf", url }],
			itemLabel: (r: unknown) => r,
		} as never).container.querySelector("a.ca-file-upload__file-name");

	it("links only what is safe to open", () => {
		expect(link("javascript:alert(1)")).toBeNull();
		expect(link("https://app.test/a.pdf")?.getAttribute("href")).toBe("https://app.test/a.pdf");
		expect(link("blob:https://app.test/1")?.getAttribute("href")).toBe("blob:https://app.test/1");
	});
});
