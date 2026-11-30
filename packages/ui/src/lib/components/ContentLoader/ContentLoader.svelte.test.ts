import { afterEach, describe, expect, it, vi } from "vitest";
import { render } from "vitest-browser-svelte";
import { checkA11y } from "../../../../tests/a11y";
import { setLocale } from "../../i18n/state.svelte";
import Harness from "./ContentLoader.test.svelte";

// Timers are plain setTimeout: a fake clock installed BEFORE render owns them, so every boundary
// below (199/200, 299/300, 2999/3000 ms) is exact whatever the load.
const fake = () => vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
const mark = () => document.querySelector(".ca-content-loader__mark");
const caption = () => document.querySelector(".ca-content-loader__caption");
const root = () => document.querySelector<HTMLElement>(".ca-content-loader") as HTMLElement;

afterEach(() => {
	vi.useRealTimers();
	setLocale("en");
});

describe("ContentLoader", () => {
	it("renders nothing visible when loading ends before delayMs", async () => {
		fake();
		const screen = await render(Harness, { props: { delayMs: 300 } });
		await vi.advanceTimersByTimeAsync(200);
		expect(mark()).toBeNull();
		expect(root().getAttribute("aria-busy")).toBe("true");
		await screen.rerender({ loading: false, delayMs: 300 });
		await vi.advanceTimersByTimeAsync(5000);
		expect(mark()).toBeNull();
		expect(caption()).toBeNull();
		expect(root().hasAttribute("aria-busy")).toBe(false);
		expect(screen.getByTestId("content").element().textContent).toBe("Loaded");
	});

	it("shows the mark at delayMs and the late caption at captionAfterMs", async () => {
		fake();
		await render(Harness, { props: { delayMs: 300, captionAfterMs: 3000 } });
		await vi.advanceTimersByTimeAsync(299);
		expect(mark()).toBeNull();
		await vi.advanceTimersByTimeAsync(1);
		expect(mark()).not.toBeNull();
		expect(caption()).toBeNull();
		await vi.advanceTimersByTimeAsync(2699);
		expect(caption()).toBeNull();
		await vi.advanceTimersByTimeAsync(1);
		expect(caption()?.textContent).toBe("Still loading…");
	});

	it("hides the content and marks the container busy while loading", async () => {
		fake();
		const screen = await render(Harness, { props: { delayMs: 0 } });
		await vi.advanceTimersByTimeAsync(0);
		expect(root().getAttribute("aria-busy")).toBe("true");
		expect(root().getAttribute("role")).toBe("group");
		expect(root().getAttribute("aria-label")).toBe("Loading…");
		expect(screen.getByTestId("content").element().closest("[hidden]")).not.toBeNull();
		expect(mark()).not.toBeNull();
	});

	it("announces the late caption once through the shared live region", async () => {
		fake();
		await render(Harness, { props: { delayMs: 100, captionAfterMs: 1000 } });
		await vi.advanceTimersByTimeAsync(1000);
		expect(caption()).not.toBeNull();
		vi.useRealTimers();
		await expect
			.poll(() => document.querySelector("[aria-live=polite]")?.textContent)
			.toBe("Still loading…");
		expect(document.querySelectorAll(".ca-content-loader [role=status]").length).toBe(0);
	});

	it("keeps the same reserved height while loading and once loaded", async () => {
		const screen = await render(Harness, {
			props: { delayMs: 0, minHeight: "300px", loading: true },
		});
		await expect.poll(() => mark()).not.toBeNull();
		const loadingHeight = root().getBoundingClientRect().height;
		expect(loadingHeight).toBe(300);
		await screen.rerender({ delayMs: 0, minHeight: "300px", loading: false });
		await expect.poll(() => root().hasAttribute("aria-busy")).toBe(false);
		expect(root().getBoundingClientRect().height).toBe(loadingHeight);
	});

	it("renders a custom mark and the pt-BR caption, with no a11y violations", async () => {
		setLocale("pt-BR");
		fake();
		const screen = await render(Harness, {
			props: { delayMs: 10, captionAfterMs: 50, withMark: true },
		});
		await vi.advanceTimersByTimeAsync(50);
		vi.useRealTimers();
		expect(screen.getByTestId("custom-mark").element()).toBeTruthy();
		expect(caption()?.textContent).toBe("Ainda carregando…");
		expect(await checkA11y(screen.container)).toHaveNoViolations();
	});
});
