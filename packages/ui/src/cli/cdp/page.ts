// The slice of a Playwright `Page` the audit and `compare` use, over the DevTools protocol (#2216).
import { writeFileSync } from "node:fs";
import type { CdpSession } from "./connection.ts";
import { NetworkEvents } from "./network.ts";
import { callExpression } from "./serialize.ts";

const KEYS: Record<string, { code: string; keyCode: number; text?: string }> = {
	Enter: { code: "Enter", keyCode: 13, text: "\r" },
	Escape: { code: "Escape", keyCode: 27 },
	Tab: { code: "Tab", keyCode: 9 },
};
const GONE =
	/Inspected target navigated or closed|Cannot find context|Execution context was destroyed/;

type InPage = (arg: never) => unknown;
interface Size {
	width: number;
	height: number;
}

export class CdpPage extends NetworkEvents {
	#touch: boolean;
	#features: Record<string, string>;
	readonly keyboard = { press: (key: string) => this.#press(key) };

	constructor(
		session: CdpSession,
		frame: string,
		options: { touch: boolean; colorScheme?: string }
	) {
		super(session, frame);
		this.#touch = options.touch;
		this.#features = options.colorScheme ? { "prefers-color-scheme": options.colorScheme } : {};
	}

	/** What Playwright sets on a page of its own: focus as if in front, touch, the scheme, `en-US`. */
	async start(viewport: Size): Promise<void> {
		await this.listen();
		await this.setViewportSize(viewport);
		await this.session.send("Emulation.setFocusEmulationEnabled", { enabled: true });
		await this.session.send("Emulation.setTouchEmulationEnabled", { enabled: this.#touch });
		const { userAgent } = await this.session.send("Browser.getVersion");
		await this.session.send("Emulation.setUserAgentOverride", {
			userAgent,
			acceptLanguage: "en-US",
		});
		await this.session.send("Emulation.setLocaleOverride", { locale: "en-US" });
		await this.emulateMedia({});
	}

	async setViewportSize({ width, height }: Size): Promise<void> {
		await this.session.send("Emulation.setDeviceMetricsOverride", {
			width,
			height,
			deviceScaleFactor: 1,
			mobile: false,
		});
	}

	async emulateMedia({
		reducedMotion,
		colorScheme,
	}: {
		reducedMotion?: "reduce" | "no-preference" | null;
		colorScheme?: "light" | "dark";
	}): Promise<void> {
		if (reducedMotion !== undefined)
			this.#features["prefers-reduced-motion"] = reducedMotion ?? "no-preference";
		if (colorScheme) this.#features["prefers-color-scheme"] = colorScheme;
		const features = Object.entries(this.#features).map(([name, value]) => ({ name, value }));
		await this.session.send("Emulation.setEmulatedMedia", { media: "", features });
	}

	async addInitScript(script: InPage | string, arg?: unknown): Promise<void> {
		const source = typeof script === "string" ? script : callExpression(script, arg);
		await this.session.send("Page.addScriptToEvaluateOnNewDocument", { source });
	}

	// oxlint-disable-next-line typescript/no-explicit-any -- as `PlaywrightPageLike.evaluate`
	async evaluate(fn: InPage, arg?: unknown): Promise<any> {
		const r = await this.session
			.send("Runtime.evaluate", {
				expression: callExpression(fn, arg),
				awaitPromise: true,
				returnByValue: true,
				userGesture: true,
			})
			.catch((e: Error) => {
				throw GONE.test(e.message) ? new Error("Execution context was destroyed") : e;
			});
		const thrown = r.exceptionDetails;
		if (thrown) throw new Error(thrown.exception?.description ?? thrown.text);
		return r.result.value;
	}

	async screenshot(options: { path?: string; fullPage?: boolean } = {}): Promise<Buffer> {
		// Playwright's `animations: "disabled"`: a transition is drawn at its end.
		await this.evaluate(() => {
			for (const a of document.getAnimations())
				if (a.effect?.getComputedTiming().endTime !== Number.POSITIVE_INFINITY) a.finish();
		});
		const { data } = await this.session.send("Page.captureScreenshot", {
			format: "png",
			captureBeyondViewport: options.fullPage === true,
			...(options.fullPage ? { clip: { ...(await this.#document()), x: 0, y: 0, scale: 1 } } : {}),
		});
		const png = Buffer.from(data, "base64");
		if (options.path) writeFileSync(options.path, png);
		return png;
	}

	async close(): Promise<void> {
		await this.session.send("Page.close");
	}

	async #document(): Promise<Size> {
		const { cssContentSize } = await this.session.send("Page.getLayoutMetrics");
		return { width: cssContentSize.width, height: cssContentSize.height };
	}

	async #press(key: string): Promise<void> {
		const k = KEYS[key];
		if (!k) throw new Error(`the key "${key}" needs Playwright`);
		const event = { key, code: k.code, windowsVirtualKeyCode: k.keyCode };
		await this.session.send("Input.dispatchKeyEvent", {
			...event,
			type: k.text ? "keyDown" : "rawKeyDown",
			...(k.text ? { text: k.text } : {}),
		});
		await this.session.send("Input.dispatchKeyEvent", { ...event, type: "keyUp" });
	}
}
