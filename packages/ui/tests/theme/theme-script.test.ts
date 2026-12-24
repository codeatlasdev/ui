import { afterAll, beforeEach, describe, expect, it } from "bun:test";
import { GlobalRegistrator } from "@happy-dom/global-registrator";
import {
	type ThemeOptions,
	themeHead,
	themeScript,
} from "../../src/lib/integrations/head/theme-script.js";
import { defineTheme, fontPreloads, themeCSS } from "../../src/lib/theme/define.js";

// DOM only for this file; `afterAll` removes it so other unit files keep seeing a bare Bun global.
GlobalRegistrator.register();
afterAll(() => GlobalRegistrator.unregister());

const acme: ThemeOptions = { defaultPreset: "acme", presets: [{ id: "acme", color: "#2563EB" }] };
const html = document.documentElement;
/** The rule runtime tokens are written as: `:root` repeated, so it beats every preset block (see theme-script.ts). */
const RUNTIME_RULE = (decls: string) => `:root:root:root{${decls}}`;
let dark = false;
const listeners: Array<() => void> = [];

function run(opts: ThemeOptions = acme) {
	new Function(themeScript(opts))();
}

beforeEach(() => {
	localStorage.clear();
	html.className = "";
	for (const a of [...html.attributes]) html.removeAttribute(a.name);
	document.head.innerHTML = "";
	dark = false;
	listeners.length = 0;
	window.matchMedia = ((q: string) => ({
		get matches() {
			return q.includes("dark") && dark;
		},
		addEventListener: (_: string, fn: () => void) => listeners.push(fn),
	})) as unknown as typeof window.matchMedia;
});

describe("theme init script", () => {
	it("discards a stored preset this app does not know", () => {
		localStorage.setItem("ca-preset", '"amber-old"');
		run();
		expect(html.getAttribute("data-preset")).toBe("acme");
		expect(localStorage.getItem("ca-preset")).toBeNull();
	});

	it("keeps valid stored preset, scheme and style", () => {
		localStorage.setItem("ca-preset", '"violet"');
		localStorage.setItem("ca-scheme", '"light"');
		localStorage.setItem("ca-style", '"solid"');
		run();
		expect(html.getAttribute("data-preset")).toBe("violet");
		expect(html.getAttribute("data-style")).toBe("solid");
		expect(html.classList.contains("dark")).toBe(false);
	});

	it("discards invalid scheme/style and unparsable values", () => {
		localStorage.setItem("ca-scheme", '"sepia"');
		localStorage.setItem("ca-style", "{not json");
		run({ ...acme, defaultScheme: "dark", defaultStyle: "flat" });
		expect(html.classList.contains("dark")).toBe(true);
		expect(html.getAttribute("data-style")).toBe("flat");
		expect(localStorage.getItem("ca-scheme")).toBeNull();
		expect(localStorage.getItem("ca-style")).toBeNull();
	});

	it("sets theme-color to the preset surface hex and follows the OS under `system`", () => {
		run({ ...acme, defaultScheme: "system" });
		const meta = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]');
		const colors = defineTheme(acme).themeColor.acme;
		expect(meta?.content).toBe(colors.light);
		dark = true;
		for (const fn of listeners) fn();
		expect(html.classList.contains("dark")).toBe(true);
		expect(meta?.content).toBe(colors.dark);
	});

	it("replays persisted runtime tokens and drops unsafe entries", () => {
		localStorage.setItem(
			"ca-runtime-tokens",
			JSON.stringify({ "--ca-brand-main": "#ff0000", color: "red", "--ca-x": "}body{" })
		);
		run();
		expect(document.getElementById("ca-runtime-tokens")?.textContent).toBe(
			RUNTIME_RULE("--ca-brand-main:#ff0000;")
		);
	});

	it("emits a rule that out-ranks a brand preset's dark block (.dark[data-preset], 0,2,0)", () => {
		localStorage.setItem("ca-runtime-tokens", JSON.stringify({ "--ca-brand-main": "#ff0000" }));
		run();
		const rule = document.getElementById("ca-runtime-tokens")?.textContent ?? "";
		const selector = rule.slice(0, rule.indexOf("{"));
		// Specificity of a compound of `:root` (pseudo-class, 0,1,0 each): needs strictly more than 0,2,0.
		expect(selector.split(":root").length - 1).toBeGreaterThanOrEqual(3);
	});
});

describe("a page's own theme-color (#1838)", () => {
	const pin = (light: string, dark: string) => {
		const m = document.createElement("meta");
		m.name = "theme-color";
		m.content = light;
		m.setAttribute("data-ca-light", light);
		m.setAttribute("data-ca-dark", dark);
		document.head.appendChild(m);
		return m;
	};
	const metas = () => document.querySelectorAll<HTMLMetaElement>('meta[name="theme-color"]');

	it("the init script writes the page's value for the scheme, not the preset's", () => {
		const page = pin("#fafafa", "#050505");
		run({ ...acme, defaultScheme: "dark" });
		expect([...metas()]).toEqual([page]);
		expect(page.content).toBe("#050505");
	});

	it("headFirst moves the page's meta ahead of the init script", async () => {
		const { headFirst } = await import("../../src/lib/integrations/head/head-first.js");
		const meta =
			'<meta name="theme-color" content="#fff" data-ca-light="#fff" data-ca-dark="#000">';
		const out = headFirst(
			`<html><head><meta charset="utf-8"><title>t</title>${meta}</head>`,
			"<script>"
		);
		expect(out).toBe(`<html><head><meta charset="utf-8">${meta}<script><title>t</title></head>`);
	});

	it("headFirst moves only a meta of <head>, never one in <body>", async () => {
		const { headFirst } = await import("../../src/lib/integrations/head/head-first.js");
		const meta =
			'<meta name="theme-color" content="#fff" data-ca-light="#fff" data-ca-dark="#000">';
		const html = `<html><head><title>t</title></head><body>${meta}</body></html>`;
		expect(headFirst(html, "<script>")).toBe(
			`<html><head><script><title>t</title></head><body>${meta}</body></html>`
		);
	});

	it("writeThemeColor keeps the page's value and drops a sampled or preset meta", async () => {
		const { writeThemeColor } = await import("../../src/lib/theme/page-theme-color.js");
		writeThemeColor("#123456", false);
		expect(metas()[0]?.content).toBe("#123456");
		const page = pin("#fafafa", "#050505");
		writeThemeColor("#123456", true);
		expect([...metas()]).toEqual([page]);
		expect(page.content).toBe("#050505");
		page.remove();
		writeThemeColor("#654321", true);
		expect(metas()[0]?.content).toBe("#654321");
	});
});

describe("theme init script robustness", () => {
	const blockStorage = () => {
		const real = Object.getOwnPropertyDescriptor(window, "localStorage");
		Object.defineProperty(window, "localStorage", {
			configurable: true,
			get() {
				throw new DOMException("denied", "SecurityError");
			},
		});
		return () => {
			if (real) Object.defineProperty(window, "localStorage", real);
		};
	};

	it("still paints the default theme when storage is blocked (private mode, cookies off)", () => {
		const restore = blockStorage();
		try {
			run({ ...acme, defaultScheme: "dark", defaultStyle: "flat" });
		} finally {
			restore();
		}
		expect(html.getAttribute("data-preset")).toBe("acme");
		expect(html.getAttribute("data-style")).toBe("flat");
		expect(html.classList.contains("dark")).toBe(true);
	});

	it("still paints the stored theme when removing a corrupt entry throws", () => {
		localStorage.setItem("ca-preset", '"gone"');
		localStorage.setItem("ca-style", '"solid"');
		const remove = Storage.prototype.removeItem;
		Storage.prototype.removeItem = () => {
			throw new DOMException("quota", "QuotaExceededError");
		};
		try {
			run();
		} finally {
			Storage.prototype.removeItem = remove;
		}
		expect(html.getAttribute("data-preset")).toBe("acme");
		expect(html.getAttribute("data-style")).toBe("solid");
	});

	it("replays runtime tokens even when an earlier stored value is corrupt", () => {
		localStorage.setItem("ca-scheme", "{not json");
		localStorage.setItem("ca-runtime-tokens", JSON.stringify({ "--ca-brand-main": "#ff0000" }));
		run();
		expect(document.getElementById("ca-runtime-tokens")?.textContent).toBe(
			RUNTIME_RULE("--ca-brand-main:#ff0000;")
		);
	});
});

describe("themeCSS", () => {
	it("is deterministic and empty for built-in defaults", () => {
		const t = { ...acme, radius: 1.5, density: "compact" as const, fonts: { body: "Geist" } };
		expect(themeCSS(defineTheme(t))).toBe(themeCSS(defineTheme(t)));
		expect(themeCSS(defineTheme())).toBe("");
		const css = themeCSS(defineTheme(t));
		expect(css).toContain("--ca-radius-scale: 1.5;");
		expect(css).toContain("--ca-density: 0.75;");
	});
});

describe("fonts", () => {
	const inter = {
		family: "Inter",
		src: "/fonts/inter.woff2",
		weight: "100 900",
		preload: true,
		fallback: "Arial",
		fallbackMetrics: { sizeAdjust: 1.0447, ascent: "96.8%", descent: "24.1%", lineGap: "0%" },
	};

	it("keeps a plain string stack working", () => {
		const css = themeCSS(defineTheme({ fonts: { body: "Geist, system-ui, sans-serif" } }));
		expect(css).toContain("--ca-font-sans: Geist, system-ui, sans-serif;");
		expect(css).not.toContain("@font-face");
	});

	it("emits @font-face plus a size-adjusted fallback face and a stack that uses it", () => {
		const css = themeCSS(defineTheme({ fonts: { body: inter } }));
		expect(css).toContain('font-family: "Inter";');
		expect(css).toContain('src: url("/fonts/inter.woff2") format("woff2");');
		expect(css).toContain("font-weight: 100 900;");
		expect(css).toContain("font-display: swap;");
		expect(css).toContain('font-family: "Inter Fallback";');
		expect(css).toContain('src: local("Arial");');
		expect(css).toContain("size-adjust: 104.47%;");
		expect(css).toContain("ascent-override: 96.8%;");
		expect(css).toContain('--ca-font-sans: "Inter", "Inter Fallback", sans-serif;');
	});

	it("omits the fallback face and chain without fallbackMetrics", () => {
		const css = themeCSS(
			defineTheme({
				fonts: { mono: { family: "Fira Code", src: "/f.woff2", generic: "monospace" } },
			})
		);
		expect(css).not.toContain("Fallback");
		expect(css).toContain('--ca-font-mono: "Fira Code", monospace;');
	});

	it("preloads only preload:true fonts, once per URL, as crossorigin font links", () => {
		const t = defineTheme({
			fonts: { body: inter, display: inter, mono: { family: "M", src: "/m.woff2" } },
		});
		expect(fontPreloads(t)).toBe(
			'<link rel="preload" as="font" type="font/woff2" href="/fonts/inter.woff2" crossorigin>'
		);
		expect(themeHead({ fonts: { body: inter } }).startsWith('<link rel="preload"')).toBe(true);
		expect(themeHead({ fonts: { mono: { family: "M", src: "/m.woff2" } } })).not.toContain(
			"preload"
		);
	});

	it("cannot be broken out of the stylesheet or attribute by a hostile family or url", () => {
		const t = defineTheme({
			fonts: { body: { family: 'A"}body{x:y', src: '/a"><script>.woff2', preload: true } },
		});
		expect(themeCSS(t)).not.toMatch(/"}body\{/);
		expect(fontPreloads(t)).not.toContain("<script>");
	});
});

// #1795: a desktop shell sets its own pre-paint attributes and classes through the kit script instead of a copy of it.
describe("prepaint (#1795)", () => {
	const shell: ThemeOptions = {
		...acme,
		prepaint: {
			attributes: { "data-style": "solid", "data-window": "opaque" },
			classes: ["custom-chrome", "tiling-wm"],
			script: "if (html.getAttribute('data-window') === 'opaque') html.classList.add('probed');",
		},
	};

	it("sets the attributes and classes on <html> and runs the script, beside the kit's own work", () => {
		run(shell);
		expect(html.getAttribute("data-style")).toBe("solid");
		expect(html.getAttribute("data-window")).toBe("opaque");
		expect(html.classList.contains("custom-chrome")).toBe(true);
		expect(html.classList.contains("tiling-wm")).toBe(true);
		expect(html.classList.contains("probed")).toBe(true);
		expect(html.getAttribute("data-preset")).toBe("acme");
		window.dispatchEvent(new Event("pointerdown"));
		expect(html.getAttribute("data-ca-focus")).toBe("pointer");
	});

	it("a script that throws leaves the rest applied", () => {
		run({ ...acme, prepaint: { classes: ["kept"], script: "throw new Error('probe')" } });
		expect(html.classList.contains("kept")).toBe(true);
		expect(html.getAttribute("data-preset")).toBe("acme");
	});

	it("costs nothing when unset, cannot close the script tag, and reaches themeHead", () => {
		expect(themeScript({ ...acme, prepaint: {} })).toBe(themeScript(acme));
		const sneaky = themeScript({
			...acme,
			prepaint: { attributes: { "data-x": "</script><b>" }, script: "var s='</script>'" },
		});
		expect(sneaky.toLowerCase()).not.toContain("</script");
		expect(themeHead(shell)).toContain("custom-chrome");
	});

	it("refuses a name that is not an attribute or a class", () => {
		expect(() => themeScript({ ...acme, prepaint: { attributes: { "a b": "x" } } })).toThrow(/a b/);
		expect(() => themeScript({ ...acme, prepaint: { classes: ["two words"] } })).toThrow(
			/two words/
		);
	});
});

// #2588: the saved transparency choice is on <html> before the first paint; following the OS needs no script.
describe("theme init script: transparency", () => {
	it("applies a stored choice and leaves `system` to the stylesheet", () => {
		for (const choice of ["reduced", "full"]) {
			localStorage.setItem("ca-transparency", JSON.stringify(choice));
			run();
			expect(html.getAttribute("data-ca-transparency")).toBe(choice);
			html.removeAttribute("data-ca-transparency");
		}
		for (const stored of ['"system"', '"nope"', "{broken"]) {
			localStorage.setItem("ca-transparency", stored);
			run();
			expect(html.hasAttribute("data-ca-transparency")).toBe(false);
		}
	});
});

describe("theme init script: density (#2585)", () => {
	const sheet = () => document.getElementById("ca-runtime-tokens")?.textContent;

	it("replays the choice beside the runtime tokens, and survives a broken one", () => {
		localStorage.setItem("ca-density", '{"--ca-density":"0.75"}');
		localStorage.setItem("ca-runtime-tokens", '{"--ca-radius-md":"4px"}');
		run();
		expect(sheet()).toBe(":root:root:root{--ca-density:0.75;--ca-radius-md:4px;}");
		document.getElementById("ca-runtime-tokens")?.remove();
		localStorage.setItem("ca-density", "{broken");
		run();
		expect(sheet()).toBe(":root:root:root{--ca-radius-md:4px;}");
	});
});

describe("themeScript keeps an early install event (#2571)", () => {
	it("hands it to code that loads after the event fired", async () => {
		run();
		const event = new Event("beforeinstallprompt");
		window.dispatchEvent(event);
		const late = await import(
			"../../src/lib/pwa/install-event.ts?fresh=early" as "../../src/lib/pwa/install-event.ts"
		);
		expect(late.installState().deferred).toBe(event as never);
		late.takeInstall();
		expect(late.installState().deferred).toBeNull();
	});
});
