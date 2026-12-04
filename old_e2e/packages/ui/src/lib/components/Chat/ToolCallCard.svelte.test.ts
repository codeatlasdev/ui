import { createRawSnippet } from "svelte";
import { afterEach, describe, expect, it, vi } from "vitest";
import { userEvent } from "vitest/browser";
import { render } from "vitest-browser-svelte";
import { checkA11y } from "../../../../tests/a11y";
import { q } from "../../../../tests/dom";
import { reduceMotion, resetMedia } from "../../../../tests/media";
import { setLocale } from "../../i18n/index.js";
import type { ToolPartState } from "./chat.js";
import ToolCallCard from "./ToolCallCard.svelte";

const part = (state: ToolPartState, extra: Record<string, unknown> = {}) => ({
	name: "sessions_connect_whatsapp",
	state,
	input: { phone: "+55 11 99999-0000" },
	...extra,
});
const status = (c: HTMLElement) => q(c, '[role="status"]').textContent?.trim();

afterEach(async () => {
	vi.useRealTimers();
	setLocale("en");
	await resetMedia();
});

describe("ToolCallCard states", () => {
	it("draws four distinct states, each with its own name", async () => {
		const seen = new Set<string>();
		for (const [state, name] of [
			["input-available", "Waiting to run"],
			["running", "Running"],
			["output-available", "Done"],
			["output-error", "Failed"],
		] as const) {
			const screen = await render(ToolCallCard, { part: part(state), label: "Connect WhatsApp" });
			await expect
				.element(screen.getByRole("group", { name: `Connect WhatsApp: ${name}` }))
				.toBeVisible();
			seen.add(q(screen.container, ".ca-toolcall__icon svg").getAttribute("class") ?? "");
			expect(await checkA11y(screen.container)).toHaveNoViolations();
			screen.unmount();
		}
		expect(seen.size).toBe(4);
	});

	it("shows the human label and the technical name", async () => {
		const screen = await render(ToolCallCard, { part: part("running"), label: "Connect WhatsApp" });
		await expect.element(screen.getByText("Connect WhatsApp", { exact: true })).toBeVisible();
		await expect.element(screen.getByText("sessions_connect_whatsapp")).toBeVisible();
	});

	it("an error inside a successful output is an error, not a check", async () => {
		const screen = await render(ToolCallCard, {
			part: part("output-available", { output: { error: "Number not found" } }),
			errorFrom: (o: unknown) => (o as { error?: string })?.error ?? null,
		});
		const card = q(screen.container, ".ca-toolcall");
		expect(card.dataset.state).toBe("error");
		await expect.element(screen.getByText("Number not found")).toBeVisible();
		expect(q(screen.container, ".ca-toolcall__icon svg").getAttribute("class")).not.toContain(
			"lucide-check"
		);
		expect(await checkA11y(screen.container)).toHaveNoViolations();
	});

	it("an output-error part shows its errorText", async () => {
		const screen = await render(ToolCallCard, {
			part: part("output-error", { errorText: "Quota exceeded" }),
		});
		await expect.element(screen.getByText("Quota exceeded")).toBeVisible();
	});

	it("without an answer in 30 s it fails instead of spinning", async () => {
		setLocale("pt-BR");
		vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
		const screen = await render(ToolCallCard, { part: part("running") });
		await vi.advanceTimersByTimeAsync(29_999);
		expect(q(screen.container, ".ca-toolcall").dataset.state).toBe("running");
		await vi.advanceTimersByTimeAsync(1);
		expect(q(screen.container, ".ca-toolcall").dataset.state).toBe("error");
		await expect.element(screen.getByText("Sem resposta da ferramenta")).toBeVisible();
		expect(screen.container.querySelector(".ca-toolcall__spin")).toBeNull();
	});

	it("a finished call never times out", async () => {
		vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
		const screen = await render(ToolCallCard, { part: part("output-available", { output: "ok" }) });
		await vi.advanceTimersByTimeAsync(60_000);
		expect(q(screen.container, ".ca-toolcall").dataset.state).toBe("done");
	});

	it("says the new state once, in a status region", async () => {
		const screen = await render(ToolCallCard, { part: part("running"), label: "Connect" });
		expect(status(screen.container)).toBe("Connect: Running");
		await screen.rerender({ part: part("output-available", { output: "ok" }) });
		await expect.poll(() => status(screen.container)).toBe("Connect: Done");
	});

	it("shows the approval slot while it waits for a yes", async () => {
		const approval = createRawSnippet(() => ({ render: () => "<p>Send to Ana?</p>" }));
		const screen = await render(ToolCallCard, { part: part("approval-requested"), approval });
		await expect.element(screen.getByText("Send to Ana?")).toBeVisible();
		expect(q(screen.container, ".ca-toolcall").dataset.state).toBe("awaiting_approval");
		expect(await checkA11y(screen.container)).toHaveNoViolations();
	});
});

describe("ToolCallCard result", () => {
	const out = { lines: Array.from({ length: 40 }, (_, i) => `row ${i}`) };

	it("Enter and Space toggle the result and keep focus", async () => {
		const screen = await render(ToolCallCard, { part: part("output-available", { output: out }) });
		const toggle = screen.getByRole("button", { name: "Show result" });
		const el = toggle.element() as HTMLElement;
		el.focus();
		expect(el.getAttribute("aria-expanded")).toBe("false");
		await userEvent.keyboard("{Enter}");
		expect(el.getAttribute("aria-expanded")).toBe("true");
		expect(document.activeElement).toBe(el);
		expect(await checkA11y(screen.container)).toHaveNoViolations();
		await userEvent.keyboard(" ");
		expect(el.getAttribute("aria-expanded")).toBe("false");
		expect(document.activeElement).toBe(el);
	});

	it("caps the output at 8 lines and scrolls the rest", async () => {
		const screen = await render(ToolCallCard, {
			part: part("output-available", { output: out }),
			open: true,
		});
		const pre = q(screen.container, ".ca-toolcall__output");
		const cs = getComputedStyle(pre);
		const lines =
			(pre.clientHeight - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom)) /
			parseFloat(cs.lineHeight);
		expect(lines).toBeLessThanOrEqual(8.01);
		expect(pre.scrollHeight).toBeGreaterThan(pre.clientHeight);
	});

	it("renders a result snippet instead of the JSON", async () => {
		const result = createRawSnippet(() => ({
			render: () => "<img alt='QR code' width='20' height='20'>",
		}));
		const screen = await render(ToolCallCard, {
			part: part("output-available", { output: { qr: "x" } }),
			result,
			open: true,
		});
		await expect.element(screen.getByAltText("QR code")).toBeInTheDocument();
		expect(screen.container.querySelector(".ca-toolcall__output")).toBeNull();
	});
});

describe("ToolCallCard motion", () => {
	const spin = (c: HTMLElement) => getComputedStyle(q(c, ".ca-toolcall__spin")).animationName;

	it("spins, and holds still under reduced motion", async () => {
		const screen = await render(ToolCallCard, { part: part("running") });
		expect(spin(screen.container)).not.toBe("none");
		await reduceMotion();
		await vi.waitFor(() => expect(spin(screen.container)).toBe("none"));
	});
});

describe("ToolCallCard in a narrow column", () => {
	it("keeps the name readable: state and toggle move below it", async () => {
		// A chat column on a phone: 240px. The head was one row, so icon, state and "Show result" left the name ~60px.
		const { detect } = await import("../../testing/detectors.js");
		const screen = await render(ToolCallCard, {
			part: part("output-available", { output: { sent: 3 } }),
			label: "Message 3 customers",
			style: "inline-size: 240px",
		});
		const label = q(screen.container, ".ca-toolcall__label");
		expect(label.getBoundingClientRect().width).toBeGreaterThan(120);
		expect(await detect(window, { only: ["label-measure"] })).toEqual([]);
	});
});
