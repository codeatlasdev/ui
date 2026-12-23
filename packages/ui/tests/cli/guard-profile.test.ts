import { afterAll, describe, expect, it } from "bun:test";
import { join } from "node:path";
import { runDoctor } from "../../src/cli/doctor.ts";
import { loadGuardConfig } from "../../src/cli/ui-guard-config.ts";
import { guardSource } from "../../src/cli/ui-guard.ts";
import { rules } from "../../src/lib/rules/index.ts";
import { RULE_PROFILES } from "../../src/lib/rules/profiles.ts";
import { project } from "../_helpers/project";
import { cleanTmp } from "../_helpers/tmp";

// #1797: a desktop or embedded window (Tauri, Electron) has no browser bar, notch or virtual keyboard, and sets its
// type on a desktop scale. `"profile": "native"` turns off the rules that only hold in a phone browser; the rest stay.
afterAll(cleanTmp);

const BIN = join(import.meta.dir, "../../bin/codeatlas-ui.ts");
const CSS = ":root { font-size: 13px; }\n.tray { height: 100vh; }\n.a { color: #123456; }\n";
const config = (json: object) =>
	join(project({ "ui-guard.config.json": JSON.stringify(json) }), "ui-guard.config.json");
const found = (file: string, profile?: "web" | "native") =>
	guardSource("app.css", CSS, loadGuardConfig(file, profile))
		.map((v) => v.rule)
		.sort();

describe("guard profile (#1797)", () => {
	it("native drops the phone-browser rules and keeps the others; web keeps them all", () => {
		expect(found(config({ profile: "native" }))).toEqual(["hex"]);
		expect(found(config({}))).toEqual(["hex", "px", "viewport-unit"]);
	});

	it("checks raw px against the app's own scale, in either profile", () => {
		const css =
			".log { font-size: 12px; line-height: 18px; border-width: 0.5px; }\n.x { font-size: 15px; }\n";
		const scale = { "font-size": [11, 12, 13], "line-height": [18], "border-width": [0.5] };
		const px = (json: object, profile?: "web" | "native") =>
			guardSource("app.css", css, loadGuardConfig(config(json), profile))
				.filter((v) => v.rule === "px")
				.map((v) => `${v.line} ${v.message}`);
		const off15 = ["2 raw size 15px: use a --ca-space-* or radius token"];
		expect(px({ profile: "native", scale })).toEqual(off15);
		expect(px({ scale }, "web")).toEqual(off15);
		expect(px({ profile: "native" })).toEqual([]);
		expect(px({ profile: "native", scale, rules: { px: "off" } })).toEqual([]);
		expect(() => loadGuardConfig(config({ scale: { "font-size": ["12px"] } }))).toThrow("scale");
	});

	it("passes the breakpoints and the motion budget the app declares, and nothing else (#2231)", () => {
		const css = [
			"@media (min-width: 768px) { a { top: 0; } }",
			"@media (max-width: 767px) { a { top: 0; } }",
			"@media (max-width: 767.98px) { a { top: 0; } }",
			"@media (max-width: 768px) { a { top: 0; } }",
			"@media (min-width: 900px) { a { top: 0; } }",
			".hero { transition: opacity 1.2s; }",
			".hero { animation: zoom 1300ms; }",
		].join("\n");
		const of = (json: object) =>
			guardSource("app.css", css, loadGuardConfig(config(json))).map((v) => `${v.line} ${v.rule}`);
		expect(of({ breakpoints: [768, 1025], motion: { maxDurationMs: 1200 } })).toEqual([
			"4 breakpoint",
			"7 motion",
		]);
		expect(of({})).toEqual(
			[1, 2, 3, 4].map((n) => `${n} breakpoint`).concat("6 motion", "7 motion")
		);
	});

	it.each([
		[{ breakpoints: ["768px"] }, "breakpoints"],
		[{ breakpoints: 768 }, "breakpoints"],
		[{ motion: 1200 }, "motion"],
		[{ motion: { maxDurationMs: "1.2s" } }, "motion"],
		[{ motion: { maxDuration: 1200 } }, "motion"],
	])("stops on %j", (json, key) => {
		expect(() => loadGuardConfig(config(json))).toThrow(`ui-guard.config.json: ${key}`);
	});

	it("--profile overrides the config, and a rule turned off stays off in either profile", () => {
		expect(found(config({ profile: "native" }), "web")).toEqual(["hex", "px", "viewport-unit"]);
		expect(found(config({ rules: { hex: "off" } }), "native")).toEqual([]);
	});

	it("lint --profile native names the profile in its off line and reports no 100vh", () => {
		const root = project({ "src/app.css": CSS });
		const r = Bun.spawnSync(["bun", BIN, "lint", "--profile", "native"], { cwd: root });
		const out = r.stdout.toString();
		expect(out).toMatch(
			/^off: .*\bpx\b.*\(rules in ui-guard.config.json and the native profile\)$/m
		);
		expect(out).toContain("src/app.css:3 hex");
		expect(out).not.toContain("src/app.css:2 viewport-unit");
		expect(r.exitCode).toBe(1);
	});

	// A key that is not the id of a rule `lint` runs (`guard/<name>`) would turn nothing off, silently.
	it("every profiled rule is a lint rule of the registry", () => {
		const linted = new Set(rules.flatMap((r) => (r.lint?.startsWith("guard/") ? [r.id] : [])));
		expect(Object.keys(RULE_PROFILES).filter((id) => !linted.has(id))).toEqual([]);
	});

	it("an unknown profile stops the run and names the valid ones", () => {
		expect(() => loadGuardConfig(config({ profile: "desktop" }))).toThrow(
			'ui-guard.config.json: profile must be "web" or "native"'
		);
	});
});

describe("doctor under the native profile (#1797)", () => {
	const app = (guard: object) =>
		project({
			"package.json": JSON.stringify({
				dependencies: { svelte: "^5" },
				devDependencies: { vite: "^8" },
			}),
			"index.html": '<meta name="viewport" content="width=device-width, initial-scale=1">',
			"src/app.css": ":root { font-size: 13px; }\n",
			"ui-guard.config.json": JSON.stringify(guard),
		});
	const ids = (root: string, profile?: "web" | "native") =>
		runDoctor(root, { log: () => {}, profile }).findings.map((f) => f.id);

	it("does not ask a window for viewport-fit or a 16px root size", () => {
		expect(ids(app({ profile: "native" }))).not.toContain("viewport-fit");
		expect(ids(app({ profile: "native" }))).not.toContain("root-font-size");
		expect(ids(app({}))).toEqual(expect.arrayContaining(["viewport-fit", "root-font-size"]));
		expect(ids(app({ profile: "native" }), "web")).toContain("viewport-fit");
	});
});

describe("a registered property (#2688)", () => {
	it("holds its own number: `initial-value` takes no token", () => {
		const css =
			'@property --mark { syntax: "<length>"; inherits: false; initial-value: 24px; }\n.mark { width: 24px; }\n';
		expect(guardSource("app.css", css).map((v) => `${v.line} ${v.rule}`)).toEqual(["2 px"]);
	});
});
