import { afterEach, beforeEach, describe, expect, it, mock } from "bun:test";
import { flushSync } from "svelte";
import {
	byRole,
	checkA11y,
	click,
	queryByRole,
	render,
	until,
} from "../../../../tests/_helpers/dom-layer/render.svelte.ts";
import Harness from "./FeedList.retry.test.svelte";

// The browser's observer reports a visible target as soon as it observes it.
const Real = globalThis.IntersectionObserver;
let ends: ((inView: boolean) => void)[] = [];
beforeEach(() => {
	ends = [];
	globalThis.IntersectionObserver = class {
		constructor(private cb: IntersectionObserverCallback) {}
		on = true;
		observe() {
			const report = (isIntersecting: boolean) =>
				this.on && this.cb([{ isIntersecting } as IntersectionObserverEntry], this as never);
			ends.push(report);
			queueMicrotask(() => report(true));
		}
		disconnect() {
			this.on = false;
		}
	} as unknown as typeof IntersectionObserver;
});
afterEach(() => {
	globalThis.IntersectionObserver = Real;
});

const settle = async () => {
	for (let i = 0; i < 20; i++) {
		await new Promise((r) => setTimeout(r, 0));
		flushSync();
	}
};

function list(props: Record<string, unknown>) {
	const view = render(Harness, props);
	const retry = () => queryByRole(view.container, "button", { name: "Retry" });
	const more = () => queryByRole(view.container, "button", { name: "Load more" });
	const scroller = byRole(view.container, "feed");
	return { ...view, retry, more, scroller };
}

describe("FeedList page that does not arrive (#2816)", () => {
	it("calls once for a fetch that fails, then again for a new visit or the button", async () => {
		const fail = mock();
		const v = list({ mode: "fail", onload: fail });
		await settle();
		expect(fail).toHaveBeenCalledTimes(1);
		await until(() => v.more());
		expect(await checkA11y(v.container)).toHaveNoViolations();
		await click(v.more()!);
		await settle();
		expect(fail).toHaveBeenCalledTimes(2);
		ends.at(-1)!(false);
		ends.at(-1)!(true);
		await settle();
		expect(fail).toHaveBeenCalledTimes(3);
	});

	it("stops on a rejected promise until Retry", async () => {
		const fail = mock();
		const v = list({ mode: "reject", onload: fail });
		await settle();
		expect(fail).toHaveBeenCalledTimes(1);
		ends.at(-1)!(false);
		ends.at(-1)!(true);
		await settle();
		expect(fail).toHaveBeenCalledTimes(1);
		expect(v.container.textContent).toContain("Couldn't load more");
		expect(await checkA11y(v.container)).toHaveNoViolations();
		await click(v.retry()!);
		await settle();
		expect(fail).toHaveBeenCalledTimes(2);
	});

	it("never calls while loadError is set", async () => {
		const load = mock();
		const v = list({ mode: "error", onload: load });
		await settle();
		expect(load).not.toHaveBeenCalled();
		await click(v.retry()!);
		expect(load).toHaveBeenCalledTimes(1);
	});

	it("chains while pages arrive and the end stays in view", async () => {
		const load = mock();
		const v = list({ mode: "grow", onload: load });
		await settle();
		expect(load).toHaveBeenCalledTimes(3);
		expect(v.retry()).toBeNull();
		expect(v.more()).toBeNull();
	});
});
