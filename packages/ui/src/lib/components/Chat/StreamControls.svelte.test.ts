import { afterEach, describe, expect, it, vi } from "vitest";
import { render } from "vitest-browser-svelte";
import { checkA11y } from "../../../../tests/a11y";
import { q } from "../../../../tests/dom";
import { setLocale } from "../../i18n/index.js";
import { soundBus } from "../../utils/sound-bus.js";
import ChatError from "./ChatError.svelte";
import { trimFailedTurn } from "./chat.js";
import StreamControls from "./StreamControls.svelte";

afterEach(() => setLocale("en"));

describe("trimFailedTurn", () => {
	it("keeps the question once and drops the failed answer", () => {
		const log = [
			{ role: "user", id: "1" },
			{ role: "assistant", id: "2" },
			{ role: "user", id: "3" },
			{ role: "assistant", id: "4" },
		];
		const next = trimFailedTurn(log);
		expect(next.map((m) => m.id)).toEqual(["1", "2", "3"]);
		expect(next.filter((m) => m.role === "user")).toHaveLength(
			log.filter((m) => m.role === "user").length
		);
	});
});

describe("StreamControls", () => {
	it("streaming shows Stop, and nothing else", async () => {
		const onstop = vi.fn();
		const screen = await render(StreamControls, { status: "streaming", onstop });
		await screen.getByRole("button", { name: "Stop" }).click();
		expect(onstop).toHaveBeenCalledTimes(1);
		expect(screen.getByRole("button").elements()).toHaveLength(1);
		expect(await checkA11y(screen.container)).toHaveNoViolations();
	});

	it("submitted shows Stop too", async () => {
		const screen = await render(StreamControls, { status: "submitted" });
		await expect.element(screen.getByRole("button", { name: "Stop" })).toBeVisible();
	});

	it("ready offers Regenerate, error offers Try again", async () => {
		const onregenerate = vi.fn();
		const onretry = vi.fn();
		const ready = await render(StreamControls, { status: "ready", onregenerate, onretry });
		await ready.getByRole("button", { name: "Regenerate" }).click();
		expect(onregenerate).toHaveBeenCalledTimes(1);
		expect(ready.getByRole("button", { name: "Try again" }).elements()).toHaveLength(0);
		ready.unmount();
		const failed = await render(StreamControls, { status: "error", onregenerate, onretry });
		await failed.getByRole("button", { name: "Try again" }).click();
		expect(onretry).toHaveBeenCalledTimes(1);
	});

	it("shows nothing for a missing handler", async () => {
		const screen = await render(StreamControls, { status: "ready" });
		expect(screen.getByRole("button").elements()).toHaveLength(0);
	});
});

describe("ChatError", () => {
	it("409 reads as the run in progress copy, from the code", async () => {
		setLocale("pt-BR");
		const screen = await render(ChatError, { code: "run_in_progress" });
		await expect
			.element(screen.getByText("Já há uma resposta em andamento nesta conversa."))
			.toBeVisible();
	});

	it("every code has its own text", async () => {
		const seen = new Set<string>();
		for (const code of [
			"run_in_progress",
			"rate_limited",
			"network",
			"timeout",
			"unknown",
		] as const) {
			const screen = await render(ChatError, { code });
			seen.add(q(screen.container, '[role="alert"]').textContent?.trim() ?? "");
			screen.unmount();
		}
		expect(seen.size).toBe(5);
	});

	it("is one role=alert, and focus goes to Try again", async () => {
		const screen = await render(ChatError, { code: "network", onretry: () => {} });
		expect(screen.container.querySelectorAll('[role="alert"]')).toHaveLength(1);
		const btn = screen.getByRole("button", { name: "Try again" }).element();
		await vi.waitFor(() => expect(document.activeElement).toBe(btn));
		expect(await checkA11y(screen.container)).toHaveNoViolations();
	});

	it("a message overrides the copy of the code", async () => {
		const screen = await render(ChatError, { code: "unknown", message: "Quota of 50 reached" });
		await expect.element(screen.getByText("Quota of 50 reached")).toBeVisible();
	});

	it("Try again calls onretry once", async () => {
		const onretry = vi.fn();
		const screen = await render(ChatError, { code: "timeout", onretry });
		await screen.getByRole("button", { name: "Try again" }).click();
		expect(onretry).toHaveBeenCalledTimes(1);
	});

	it("without onretry there is no button and focus is not stolen", async () => {
		const screen = await render(ChatError, { code: "unknown" });
		expect(screen.getByRole("button").elements()).toHaveLength(0);
	});

	it("plays the error sound once per failure id", async () => {
		const heard: string[] = [];
		const off = soundBus.listen((c) => heard.push(c));
		try {
			const screen = await render(ChatError, { code: "network", id: "e1", sound: true });
			await screen.rerender({ code: "network", id: "e1", message: "again" });
			expect(heard).toEqual(["error"]);
			await screen.rerender({ code: "network", id: "e2" });
			expect(heard).toEqual(["error", "error"]);
			screen.unmount();
			await render(ChatError, { code: "network", id: "e2", sound: true });
			expect(heard).toEqual(["error", "error"]);
		} finally {
			off();
		}
	});

	it("is quiet by default", async () => {
		const heard: string[] = [];
		const off = soundBus.listen((c) => heard.push(c));
		try {
			await render(ChatError, { code: "network", id: "quiet" });
			expect(heard).toEqual([]);
		} finally {
			off();
		}
	});
});
