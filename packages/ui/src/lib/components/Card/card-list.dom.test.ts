import { afterEach, describe, expect, it, spyOn } from "bun:test";
import { createRawSnippet } from "svelte";
import { render } from "../../../../tests/_helpers/dom-layer/render.svelte.ts";
import Card from "./Card.svelte";

const warn = spyOn(console, "warn").mockImplementation(() => {});
afterEach(() => warn.mockClear());

const body = (html: string) => createRawSnippet(() => ({ render: () => html }));
const doubled = () => warn.mock.calls.filter((c) => String(c[0]).includes("already padded")).length;

describe("Card: the double padding warning (#2311)", () => {
	it("is not about the room a list keeps for its numbers", () => {
		render(Card, { children: body(`<ol style="padding-inline-start: 20px"><li>One</li></ol>`) });
		expect(doubled()).toBe(0);
		// Same card, a padded wrapper: the mistake it is for.
		render(Card, { children: body(`<div style="padding-inline-start: 20px">One</div>`) });
		expect(doubled()).toBe(1);
	});
});
