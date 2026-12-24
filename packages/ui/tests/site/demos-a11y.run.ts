/**
 * One worker of `demos-a11y.slow.ts`: axe on its share of the site's live examples, under the DOM preload. `axe.run`
 * is not reentrant, so a worker checks one example at a time and the parent starts several workers.
 */
import { describe, expect, it } from "bun:test";
import { tick } from "svelte";
import { stubPopoverApi } from "../_helpers/dom-layer/popover.ts";
import { checkA11y, click, render } from "../_helpers/dom-layer/render.svelte.ts";
import { DEMOS, demoFiles } from "./demos-a11y-list.ts";

const [worker, workers] = (process.env.CA_DEMOS_WORKER ?? "0/1").split("/").map(Number);

stubPopoverApi();

// What happy-dom does not apply and a browser does at this width (1280px): `[hidden]`, and the rules in `@layer`
// that leave the shell's phone bar out. Without them axe sees elements no reader gets.
document.head.appendChild(document.createElement("style")).textContent =
	"[hidden] { display: none } .ca-bottom-nav { display: none }";
// happy-dom reports an error thrown in a handler or an effect to the window; an example that throws fails.
const errors: unknown[] = [];
window.addEventListener("error", (event) => errors.push((event as ErrorEvent).error ?? event));

// happy-dom paints nothing: `getContext` is null and ECharts throws. A context that draws nowhere lets a chart mount
// with the labels and the text axe reads.
const context: object = new Proxy(
	{ measureText: () => ({ width: 0 }) },
	{
		get: (target, key) => Reflect.get(target, key) ?? (() => context),
		set: () => true,
	}
);
HTMLCanvasElement.prototype.getContext = (() => context) as never;
// No network: a script or a frame an example asks for (a captcha, an embedded page) counts as loaded.
(
	window as unknown as { happyDOM: { settings: { handleDisabledFileLoadingAsSuccess: boolean } } }
).happyDOM.settings.handleDisabledFileLoadingAsSuccess = true;
// happy-dom's `Response` has no `bytes()`, which the code highlighter reads its engine with.
(Response.prototype as { bytes?: () => Promise<Uint8Array> }).bytes ??= async function (
	this: Response
) {
	return new Uint8Array(await this.arrayBuffer());
};

describe("every live example passes axe", () => {
	for (const file of demoFiles().filter((_, i) => i % workers === worker)) {
		it(
			file,
			async () => {
				const { default: Demo } = await import(`${DEMOS}/${file}`);
				const { container } = render(Demo);
				await tick();
				expect(container.querySelector("*"), "the example rendered nothing").not.toBeNull();
				// The body, not the container: a portal is part of the example.
				expect(await checkA11y(document.body)).toHaveNoViolations();
				const opener = container.querySelector(
					"button[aria-haspopup]:not(:disabled), button[aria-expanded='false']:not(:disabled)"
				);
				if (opener) {
					await click(opener);
					expect(await checkA11y(document.body)).toHaveNoViolations();
				}
				expect(errors.splice(0)).toEqual([]);
			},
			60_000
		);
	}
});
