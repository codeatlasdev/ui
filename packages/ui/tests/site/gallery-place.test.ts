import { afterAll, afterEach, describe, expect, it } from "bun:test";
import { GlobalRegistrator } from "@happy-dom/global-registrator";
import {
	keepPlace,
	keptPlace,
	returnTo,
	waitScript,
} from "../../../../site/src/lib/gallery-place.ts";

// The preload the script adds is answered here: there is no server.
GlobalRegistrator.register({
	url: "http://localhost/gallery/",
	settings: {
		fetch: { interceptor: { beforeAsyncRequest: async ({ window }) => new window.Response("[]") } },
	},
});
const html = document.documentElement;

/** The head of /gallery/ as the browser runs it: the string alone, with no module around it. */
function load(url: string, state: unknown = null) {
	history.replaceState(state, "", url);
	delete html.dataset.gxWait;
	document.head.replaceChildren();
	new Function(waitScript(["kind", "motion"]))();
	return "gxWait" in html.dataset;
}
const at = (top: number) => {
	const card = document.createElement("article");
	card.id = "150";
	card.getBoundingClientRect = () => ({ top }) as DOMRect;
	document.body.replaceChildren(card);
	return card;
};

afterEach(() => {
	history.scrollRestoration = "auto";
});
afterAll(() => GlobalRegistrator.unregister());

describe("where a visit to /gallery/ starts", () => {
	it("hides the top of the page while the asked place is not there", () => {
		for (const url of [
			"?pick=006",
			"?q=button",
			"?group=motion",
			"?motion=none",
			"#200",
			"#page-crm",
		])
			expect([url, load(`/gallery/${url}`)]).toEqual([url, true]);
	});

	it("shows the page at once when nothing asks for a place", () => {
		for (const url of ["", "?utm_source=x", "?cb=http://127.0.0.1:1/", "#demos"])
			expect([url, load(`/gallery/${url}`)]).toEqual([url, false]);
	});

	it("returns a card to the height it was left at", async () => {
		keepPlace(at(120), 24, 48);
		const state = history.state;
		expect(load("/gallery/", state)).toBe(true);
		expect(history.scrollRestoration).toBe("manual");
		const place = keptPlace();
		expect(place).toEqual({ card: "150", top: 120, from: 24, count: 48 });
		const moved: number[] = [];
		window.scrollBy = ((o: ScrollToOptions) => moved.push(o.top ?? 0)) as typeof window.scrollBy;
		at(900);
		returnTo(place!);
		expect(moved).toEqual([780]);
	});
});
