import { afterEach, describe, expect, it } from "bun:test";
import { flushSync } from "svelte";
import { render } from "../../../tests/_helpers/dom-layer/render.svelte.ts";
import UrlStateEffect from "./UrlStateEffect.test.svelte";

/** A history move as Back or a router makes it: the URL changes, then `popstate`. */
function moveTo(search: string) {
	history.pushState(null, "", search || location.pathname);
	dispatchEvent(new PopStateEvent("popstate"));
	flushSync();
}

describe("useUrlState values", () => {
	afterEach(() => history.replaceState(null, "", "/"));

	it("an effect reading a value re-runs only when that value changes (#1822)", () => {
		const loads: string[] = [];
		render(UrlStateEffect, { load: (stage: string) => loads.push(stage) });
		expect(loads).toEqual([""]);
		// A navigation that leaves the schema's params alone (an overlay entry, another owner's param).
		moveTo("?tab=2");
		expect(loads).toEqual([""]);
		moveTo("?tab=2&stage=won");
		expect(loads).toEqual(["", "won"]);
	});
});
