import { afterEach, describe, expect, it, vi } from "vitest";
import { render } from "vitest-browser-svelte";
import { checkA11y } from "../../../tests/a11y";
import { q } from "../../../tests/dom";
import { setLocale } from "../i18n/index.js";
import VideoCard from "./VideoCard.svelte";

afterEach(() => setLocale("en"));
const poster = "data:image/gif;base64,R0lGODlhAQABAAAAACw=";
const props = (extra: Record<string, unknown> = {}) => ({
	props: {
		src: "data:video/mp4;base64,AAAA",
		title: "Create an invoice",
		duration: 90,
		poster,
		...extra,
	},
});

describe("VideoCard (#721)", () => {
	it("shows the thumbnail, the title and the length in one named button", async () => {
		const screen = await render(VideoCard, props());
		const btn = screen.getByRole("button", { name: /Create an invoice/ });
		await expect.element(btn).toBeVisible();
		expect(btn.element().textContent).toContain("1:30");
		expect(btn.element().getAttribute("aria-label") ?? btn.element().textContent).toContain("Play");
		expect(await checkA11y(screen.container)).toHaveNoViolations();
	});

	it("reserves the thumbnail ratio (9/16 and 16/9)", async () => {
		const tall = await render(VideoCard, props({ aspect: "9/16" }));
		const t = q(tall.container, ".ca-video-card__thumb").getBoundingClientRect();
		expect(Math.abs(t.width / t.height - 9 / 16)).toBeLessThan(0.02);
		const wide = await render(VideoCard, props());
		const w = q(wide.container, ".ca-video-card__thumb").getBoundingClientRect();
		expect(Math.abs(w.width / w.height - 16 / 9)).toBeLessThan(0.02);
	});

	it("opens the player in a dialog and removes it when closed", async () => {
		const screen = await render(VideoCard, props());
		expect(document.querySelector("dialog")).toBeNull();
		await screen.getByRole("button", { name: /Create an invoice/ }).click();
		await vi.waitFor(() => expect(document.querySelector("dialog[open] .ca-video")).not.toBeNull());
		expect(document.querySelector("dialog[open]")?.getAttribute("aria-labelledby")).toBeTruthy();
		expect(await checkA11y(document.body)).toHaveNoViolations();
		(document.querySelector("dialog[open] .ca-layer-close") as HTMLElement).click();
		await vi.waitFor(() => expect(document.querySelector("dialog[open]")).toBeNull());
		expect(document.querySelector(".ca-video")).toBeNull();
	});

	it("speaks pt-BR", async () => {
		setLocale("pt-BR");
		const screen = await render(VideoCard, props());
		await expect.element(screen.getByRole("button", { name: /Reproduzir/ })).toBeVisible();
	});
});
