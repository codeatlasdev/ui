import { describe, expect, it, mock } from "bun:test";
import { createRawSnippet } from "svelte";
import {
	checkA11y,
	click,
	render,
	until,
} from "../../../../tests/_helpers/dom-layer/render.svelte.ts";
import Button from "./Button.svelte";

// DOM layer (#1354; the browser half went with Playwright, #1769): classes, attributes, handlers, the live region. Computed
// colours, hover, the token-driven disabled look, gaps and alignment (layout) are checked by hand in a browser.
const label = (text: string) => createRawSnippet(() => ({ render: () => `<span>${text}</span>` }));

describe("Button", () => {
	it("calls onclick when enabled", async () => {
		const onclick = mock();
		const screen = render(Button, { children: label("Save"), onclick });
		await click(screen.getByRole("button", { name: "Save" }));
		expect(onclick).toHaveBeenCalledTimes(1);
		expect(await checkA11y(screen.container)).toHaveNoViolations();
	});

	it("loading keeps the focus, is busy, and refuses the click and the submit (#2237)", async () => {
		const onclick = mock();
		const onsubmit = mock((e: Event) => e.preventDefault());
		const props = { children: label("Save"), type: "submit", onclick };
		const screen = render(Button, props);
		const btn = screen.getByRole("button", { name: "Save" }) as HTMLButtonElement;
		const form = document.createElement("form");
		screen.container.before(form);
		form.append(screen.container);
		form.addEventListener("submit", onsubmit);
		btn.focus();
		await screen.rerender({ loading: true, disabled: true });
		// The browser takes the focus away from a button that becomes `disabled`.
		expect(btn.disabled).toBe(false);
		expect(document.activeElement).toBe(btn);
		expect(btn.getAttribute("aria-disabled")).toBe("true");
		expect(btn.getAttribute("aria-busy")).toBe("true");
		await click(btn);
		expect(onclick).not.toHaveBeenCalled();
		expect(onsubmit).not.toHaveBeenCalled();
		await screen.rerender({ loading: false, disabled: false });
		await click(btn);
		expect([onclick.mock.calls.length, onsubmit.mock.calls.length]).toEqual([1, 1]);
		expect(await checkA11y(form)).toHaveNoViolations();
		form.remove();
	});

	it("announces when loading finishes, but not on mount or while loading", async () => {
		const polite = () => document.querySelector('[data-ca-announcer="polite"]')?.textContent ?? "";
		const screen = render(Button, { children: label("Save"), loading: true });
		await new Promise((resolve) => requestAnimationFrame(resolve));
		expect(polite()).toBe("");
		await screen.rerender({ loading: false });
		expect(await until(polite)).toBe("Finished loading");
	});

	it.each(["filled", "glass", "outlined", "ghost", "destructive"] as const)(
		"variant %s renders its class",
		(variant) => {
			const screen = render(Button, { children: label("X"), variant, size: "lg" });
			const btn = screen.getByRole("button");
			expect(btn.classList.contains(`ca-btn--${variant}`)).toBe(true);
			expect(btn.classList.contains("ca-btn--lg")).toBe(true);
		}
	);

	it("href with loading renders a disabled link", () => {
		const screen = render(Button, { children: label("Go"), href: "/x", loading: true });
		const link = screen.getByRole("link", { name: "Go" });
		expect(link.getAttribute("aria-disabled")).toBe("true");
		expect(link.getAttribute("tabindex")).toBe("-1");
	});
});

describe("Button with href forwards anchor attributes (#290)", () => {
	it("download, hreflang, ping, referrerpolicy and type reach the <a>", () => {
		const screen = render(Button, {
			children: label("Get"),
			href: "/files/report.csv",
			download: "report.csv",
			hreflang: "pt-BR",
			ping: "/ping",
			referrerpolicy: "no-referrer",
			type: "text/csv",
		});
		const link = screen.getByRole("link", { name: "Get" });
		expect(link.getAttribute("href")).toBe("/files/report.csv");
		expect(link.getAttribute("download")).toBe("report.csv");
		expect(link.getAttribute("hreflang")).toBe("pt-BR");
		expect(link.getAttribute("ping")).toBe("/ping");
		expect(link.getAttribute("referrerpolicy")).toBe("no-referrer");
		expect(link.getAttribute("type")).toBe("text/csv");
		expect(link.hasAttribute("target")).toBe(false);
		expect(link.hasAttribute("rel")).toBe(false);
	});

	it("a bare download attribute (<Button download>) is kept", () => {
		const screen = render(Button, { children: label("Get"), href: "/f", download: "" });
		expect(screen.getByRole("link", { name: "Get" }).getAttribute("download")).toBe("");
	});

	it("target=_blank adds noopener noreferrer", () => {
		const screen = render(Button, {
			children: label("Out"),
			href: "https://x.dev",
			target: "_blank",
		});
		const link = screen.getByRole("link", { name: "Out" });
		expect(link.getAttribute("target")).toBe("_blank");
		expect(link.getAttribute("rel")).toBe("noopener noreferrer");
	});

	it("a rel passed with target=_blank is kept next to noopener noreferrer", () => {
		const screen = render(Button, {
			children: label("Out"),
			href: "https://x.dev",
			target: "_blank",
			rel: "nofollow",
		});
		const rel = screen.getByRole("link", { name: "Out" }).getAttribute("rel") ?? "";
		expect(rel.split(/\s+/).sort()).toEqual(["nofollow", "noopener", "noreferrer"]);
	});

	it("a rel passed without target is forwarded as is", () => {
		const screen = render(Button, { children: label("Go"), href: "/x", rel: "nofollow" });
		expect(screen.getByRole("link", { name: "Go" }).getAttribute("rel")).toBe("nofollow");
	});

	it("without href the type stays a button type and anchor attributes are not rendered", async () => {
		const screen = render(Button, { children: label("Send"), type: "submit" });
		expect(screen.getByRole("button", { name: "Send" }).getAttribute("type")).toBe("submit");
		expect(await checkA11y(screen.container)).toHaveNoViolations();
	});
});

describe("Button tone=neutral (#357)", () => {
	it("marks the neutral tone and keeps loading and disabled", async () => {
		const neutral = render(Button, { children: label("B"), variant: "outlined", tone: "neutral" });
		expect(neutral.container.querySelector("button")?.classList.contains("ca-btn--neutral")).toBe(
			true
		);
		expect(await checkA11y(neutral.container)).toHaveNoViolations();
		const loading = render(Button, {
			children: label("Save"),
			variant: "outlined",
			tone: "neutral",
			loading: true,
		});
		expect(loading.container.querySelector("button")?.getAttribute("aria-busy")).toBe("true");
		const off = render(Button, {
			children: label("Off"),
			variant: "outlined",
			tone: "neutral",
			disabled: true,
		});
		expect(await checkA11y(off.container)).toHaveNoViolations();
	});

	it("forwards aria-expanded and other attributes (Popover triggers)", () => {
		const screen = render(Button, {
			children: label("More"),
			variant: "outlined",
			tone: "neutral",
			"aria-expanded": false,
			"aria-haspopup": "menu",
		});
		const btn = screen.getByRole("button", { name: "More" });
		expect(btn.getAttribute("aria-expanded")).toBe("false");
		expect(btn.getAttribute("aria-haspopup")).toBe("menu");
	});
});

// #1233: `text` (IconButton's old name for the background-less variant) is a deprecated alias of `ghost`.
describe("Button text variant alias", () => {
	it("renders text as ghost", () => {
		const screen = render(Button, { children: label("Skip"), variant: "text" });
		const btn = screen.getByRole("button", { name: "Skip" });
		expect(btn.classList.contains("ca-btn--ghost")).toBe(true);
		expect(btn.classList.contains("ca-btn--text")).toBe(false);
	});
});
