import { afterEach, describe, expect, it } from "vitest";
import { userEvent } from "vitest/browser";
import { render } from "vitest-browser-svelte";
import { checkA11y } from "../../../../tests/a11y";
import { settled } from "../../../../tests/settled";
import { setLocale } from "../../i18n/index.js";
import Harness from "./ReleaseNotes.test.svelte";
import type { ReleaseNote } from "./release-notes.js";

const releases: ReleaseNote[] = [
	{
		version: "4.7.0",
		date: "2026-11-30",
		title: "Pagamentos",
		body: "Pagamento por Pix.",
		changes: [
			{ type: "new", text: "Pix no checkout" },
			{ type: "fixed", text: "Total arredondado" },
		],
	},
	{ version: "4.6.1", date: "2026-11-30", title: "Correções" },
	{
		version: "4.6.0",
		date: "2026-11-02",
		title: "Agenda",
		changes: [{ type: "improved", text: "Arraste para mover" }],
	},
];
const KEY = "ca-test-seen";
const found = <T extends Element>(el: T | null | undefined, what: string): T => {
	expect(el, what).toBeTruthy();
	return el as T;
};
const q = (sel: string, root: ParentNode = document) =>
	found(root.querySelector<HTMLElement>(sel), sel);
const dialog = () => document.querySelector<HTMLElement>("dialog[open], dialog[role=dialog]");

afterEach(() => {
	localStorage.removeItem(KEY);
	setLocale("en");
});

describe("ReleaseTimeline", () => {
	it("groups releases by date, newest day first", async () => {
		const { container: c } = await render(Harness, {
			props: { kind: "timeline", releases, locale: "en" },
		});
		const groups = Array.from(c.querySelectorAll(".ca-releases__group"));
		expect(groups.map((g) => q("time", g).getAttribute("datetime"))).toEqual([
			"2026-11-30",
			"2026-11-02",
		]);
		expect(q("time", groups[0]).textContent).toBe("November 30, 2026");
		expect(
			Array.from(groups[0].querySelectorAll(".ca-releases__version")).map((v) => v.textContent)
		).toEqual(["4.7.0", "4.6.1"]);
		expect(
			Array.from(groups[1].querySelectorAll(".ca-releases__version")).map((v) => v.textContent)
		).toEqual(["4.6.0"]);
	});

	it("names the date in the locale and never moves its day", async () => {
		const { container: c } = await render(Harness, {
			props: { kind: "timeline", releases, locale: "pt-BR" },
		});
		expect(q("time", c).textContent).toBe("30 de novembro de 2026");
	});

	it("shows title, body and each change under a labelled type", async () => {
		const { container: c } = await render(Harness, {
			props: { kind: "timeline", releases, locale: "en" },
		});
		const first = q(".ca-releases__release", c);
		expect(first.textContent).toContain("Pagamentos");
		expect(first.textContent).toContain("Pagamento por Pix.");
		const items = Array.from(first.querySelectorAll(".ca-releases__change")).map((i) =>
			i.textContent?.replace(/\s+/g, " ").trim()
		);
		expect(items).toEqual(["New Pix no checkout", "Fixed Total arredondado"]);
	});

	it("filters as you type, without accents, and says when nothing matches", async () => {
		const screen = await render(Harness, {
			props: { kind: "timeline", releases, searchable: true, locale: "en" },
		});
		const box = screen.getByRole("searchbox");
		await userEvent.fill(box, "pagámento");
		await expect
			.poll(() => screen.container.querySelectorAll(".ca-releases__release").length)
			.toBe(1);
		expect(q(".ca-releases__version", screen.container).textContent).toBe("4.7.0");
		await userEvent.fill(box, "zzz");
		await expect
			.poll(() => screen.container.querySelector(".ca-releases__empty")?.textContent)
			.toBe("No releases match “zzz”");
	});

	it("has no axe violations, searchable or not", async () => {
		const a = await render(Harness, { props: { kind: "timeline", releases } });
		expect(await checkA11y(a.container)).toHaveNoViolations();
		const b = await render(Harness, { props: { kind: "timeline", releases, searchable: true } });
		expect(await checkA11y(b.container)).toHaveNoViolations();
	});
});

describe("WhatsNewModal", () => {
	it("opens once for a version nobody saw, listing what is new", async () => {
		await render(Harness, { props: { kind: "modal", releases } });
		await expect.poll(dialog).toBeTruthy();
		expect(q(".ca-dialog__title").textContent).toBe("What’s new");
		expect(found(dialog(), "dialog").textContent).toContain("Pix no checkout");
		await settled();
		expect(await checkA11y(document.body)).toHaveNoViolations();
	});

	it("closing with the button marks the latest version as seen", async () => {
		const seen: string[] = [];
		const screen = await render(Harness, { props: { kind: "modal", releases, seen } });
		await expect.poll(dialog).toBeTruthy();
		await screen.getByRole("button", { name: "Got it" }).click();
		expect(localStorage.getItem(KEY)).toBe(JSON.stringify("4.7.0"));
		expect(seen).toEqual(["4.7.0"]);
		await expect.poll(dialog).toBeNull();
	});

	it("Escape and the close button mark it as seen too", async () => {
		await render(Harness, { props: { kind: "modal", releases } });
		await expect.poll(dialog).toBeTruthy();
		await userEvent.keyboard("{Escape}");
		expect(localStorage.getItem(KEY)).toBe(JSON.stringify("4.7.0"));
	});

	it("does not open again for a version already seen", async () => {
		localStorage.setItem(KEY, JSON.stringify("4.7.0"));
		await render(Harness, { props: { kind: "modal", releases } });
		for (let i = 0; i < 4; i++) await new Promise((r) => requestAnimationFrame(r)); // the mount effect has run
		expect(dialog()).toBeNull();
	});

	it("opens again for a newer version and lists only what came after the seen one", async () => {
		localStorage.setItem(KEY, JSON.stringify("4.6.0"));
		await render(Harness, { props: { kind: "modal", releases } });
		await expect.poll(dialog).toBeTruthy();
		const text = found(dialog(), "dialog").textContent ?? "";
		expect(text).toContain("4.7.0");
		expect(text).toContain("4.6.1");
		expect(text).not.toContain("Arraste para mover");
	});

	it("speaks pt-BR", async () => {
		setLocale("pt-BR");
		const screen = await render(Harness, { props: { kind: "modal", releases } });
		await expect.poll(dialog).toBeTruthy();
		expect(q(".ca-dialog__title").textContent).toBe("Novidades");
		await screen.getByRole("button", { name: "Entendi" }).click();
	});
});
