import { afterEach, describe, expect, it } from "vitest";
import { userEvent } from "vitest/browser";
import { render } from "vitest-browser-svelte";
import { checkA11y } from "../../../../tests/a11y";
import { q } from "../../../../tests/dom";
import { setLocale } from "../../i18n/index.js";
import { hostOf, safeHref } from "./chat.js";
import InlineCitation from "./InlineCitation.svelte";
import Sources from "./Sources.svelte";

afterEach(() => setLocale("en"));

const sources = [
	{ title: "Pricing guide", url: "https://www.example.com/pricing" },
	{ title: "Trap", url: "javascript:alert(1)" },
	{ title: "Internal note" },
];

describe("safeHref", () => {
	it("keeps http(s) and relative links, drops the rest", () => {
		expect(safeHref("https://a.test/x")).toBe("https://a.test/x");
		expect(safeHref("/docs/a")).toBe("/docs/a");
		expect(safeHref("javascript:alert(1)")).toBeUndefined();
		expect(safeHref(" JaVaScRiPt:alert(1)")).toBeUndefined();
		expect(safeHref("data:text/html,x")).toBeUndefined();
		expect(safeHref("")).toBeUndefined();
		expect(hostOf("https://www.example.com/p")).toBe("example.com");
	});
});

describe("Sources", () => {
	it("lists number, title and host", async () => {
		const screen = await render(Sources, { sources });
		const items = screen.getByRole("listitem").elements();
		expect(items).toHaveLength(3);
		expect(items[0]?.textContent).toContain("1");
		expect(items[0]?.textContent).toContain("Pricing guide");
		expect(items[0]?.textContent).toContain("example.com");
		expect(await checkA11y(screen.container)).toHaveNoViolations();
	});

	it("a javascript: source is text, not a link", async () => {
		const screen = await render(Sources, { sources });
		const links = [...screen.container.querySelectorAll("a")];
		expect(links.map((a) => a.getAttribute("href"))).toEqual(["https://www.example.com/pricing"]);
		expect(screen.container.innerHTML).not.toContain("javascript:");
		await expect.element(screen.getByText("Trap")).toBeVisible();
	});

	it("an external link opens in a new tab with noopener noreferrer", async () => {
		const screen = await render(Sources, { sources });
		const a = q<HTMLAnchorElement>(screen.container, "a");
		expect(a.target).toBe("_blank");
		expect(a.rel.split(" ").sort()).toEqual(["noopener", "noreferrer"]);
	});

	it("renders nothing without sources", async () => {
		const screen = await render(Sources, { sources: [] });
		expect(screen.container.querySelector(".ca-sources")).toBeNull();
		expect(screen.container.textContent?.trim()).toBe("");
	});

	it("each row has an id the citation points at", async () => {
		const screen = await render(Sources, { sources, idPrefix: "m1" });
		expect(screen.container.querySelector("#m1-source-2")).not.toBeNull();
	});

	it("speaks Portuguese", async () => {
		setLocale("pt-BR");
		const screen = await render(Sources, { sources });
		await expect.element(screen.getByText("Fontes")).toBeVisible();
	});
});

describe("InlineCitation", () => {
	it("is a button named 'Source 1: title' that shows a visible focus ring", async () => {
		const screen = await render(InlineCitation, { n: 1, title: "Pricing guide" });
		const btn = screen.getByRole("button", { name: "Source 1: Pricing guide" });
		await expect.element(btn).toBeVisible();
		expect(btn.element().textContent?.trim()).toBe("[1]");
		await userEvent.tab();
		expect(document.activeElement).toBe(btn.element());
		const cs = getComputedStyle(btn.element());
		expect(cs.outlineStyle).not.toBe("none");
		expect(parseFloat(cs.outlineWidth)).toBeGreaterThan(0);
		expect(await checkA11y(screen.container)).toHaveNoViolations();
	});

	it("activating it focuses the source row", async () => {
		const sourcesView = await render(Sources, { sources, idPrefix: "m2" });
		const screen = await render(InlineCitation, { n: 1, title: "Pricing guide", idPrefix: "m2" });
		await screen.getByRole("button").click();
		const row = sourcesView.container.querySelector("#m2-source-1") as HTMLElement;
		expect(document.activeElement).toBe(row);
	});

	it("calls onselect with the number", async () => {
		const picked: number[] = [];
		const screen = await render(InlineCitation, {
			n: 3,
			title: "T",
			onselect: (n: number) => picked.push(n),
		});
		await screen.getByRole("button").click();
		expect(picked).toEqual([3]);
	});
});
