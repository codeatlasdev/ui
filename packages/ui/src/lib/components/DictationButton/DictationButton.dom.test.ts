import { afterEach, describe, expect, it } from "bun:test";
import { tick } from "svelte";
import {
	byRole,
	checkA11y,
	click,
	press,
	render,
} from "../../../../tests/_helpers/dom-layer/render.svelte.ts";
import DictationButton from "./DictationButton.svelte";

class Recognition {
	static live: Recognition | undefined;
	lang = "";
	continuous = false;
	interimResults = true;
	stopped = false;
	onresult?: (e: unknown) => void;
	onerror?: (e: { error: string }) => void;
	onend?: () => void;
	start() {
		Recognition.live = this;
	}
	abort() {
		this.stopped = true;
		this.onend?.();
	}
	stop() {
		this.abort();
	}
	say(text: string) {
		const result = Object.assign([{ transcript: text }], { isFinal: true });
		this.onresult?.({ resultIndex: 0, results: [result] });
	}
}
const w = window as unknown as Record<string, unknown>;
afterEach(() => {
	delete w.SpeechRecognition;
	Recognition.live = undefined;
});

// #2351: speech appends to what was typed.
describe("DictationButton (#2351)", () => {
	const setup = () => {
		w.SpeechRecognition = Recognition;
		const values: string[] = [];
		const screen = render(DictationButton, {
			value: "Hello",
			lang: "en-US",
			onchange: (v: string) => values.push(v),
		} as never);
		const button = () => byRole(screen.container, "button", { name: "Dictate" });
		return { ...screen, values, button };
	};

	it("renders nothing without the API", async () => {
		const { container } = render(DictationButton, {} as never);
		await tick();
		expect(container.querySelector("button")).toBeNull();
	});

	it("appends each phrase to the current text, edits included", async () => {
		const s = setup();
		await tick();
		await click(s.button());
		const rec = Recognition.live as Recognition;
		expect([rec.lang, s.button().getAttribute("aria-pressed")]).toEqual(["en-US", "true"]);
		rec.say(" world ");
		await s.rerender({ value: "Hello world, typed" });
		rec.say("again");
		expect(s.values).toEqual(["Hello world", "Hello world, typed again"]);
		expect(await checkA11y(s.container)).toHaveNoViolations();
	});

	it("stops when a send clears the field, and on Escape", async () => {
		const s = setup();
		await tick();
		await click(s.button());
		let rec = Recognition.live as Recognition;
		await s.rerender({ value: "" });
		expect(rec.stopped).toBe(true);
		rec.say("late");
		expect(s.values).toEqual([]);
		await click(s.button());
		rec = Recognition.live as Recognition;
		await press(s.button(), "Escape");
		expect([rec.stopped, s.button().getAttribute("aria-pressed")]).toEqual([true, "false"]);
	});

	it("says that the microphone was denied", async () => {
		const s = setup();
		await tick();
		await click(s.button());
		Recognition.live?.onerror?.({ error: "not-allowed" });
		Recognition.live?.onend?.();
		await tick();
		expect(byRole(s.container, "alert").textContent).toContain("Microphone access is blocked");
		expect(s.button().getAttribute("aria-pressed")).toBe("false");
		expect(await checkA11y(s.container)).toHaveNoViolations();
	});
});
