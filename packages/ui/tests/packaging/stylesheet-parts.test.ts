import { describe, expect, it } from "bun:test";
import { stylesheetParts } from "../../scripts/manifest/stylesheets.ts";

// #1837: a shipped style sheet documents its knobs and hooks like a component does, so restyling a static
// block through `--ca-mk-*` or `[data-variant]` is the stable way, not a workaround.
describe("style sheet override surface (#1837)", () => {
	const sheets = stylesheetParts(new Set());
	const sheet = (name: string) => sheets.find((s) => s.name === name);

	it("lists the variables of its own class stem that a sheet declares or reads", () => {
		const vars = sheet("styles/static.css")?.variables ?? [];
		for (const v of ["--ca-mk-max", "--ca-mk-gap", "--ca-mk-hero-min-h", "--ca-mk-video-ratio"])
			expect(vars).toContain(v);
		// Theme tokens and other sheets' locals stay out: they are documented elsewhere.
		expect(vars.filter((v) => !v.startsWith("--ca-mk-"))).toEqual([]);
	});

	it("lists the data attributes a sheet selects on, with the values it styles", () => {
		const data = sheet("styles/static.css")?.data ?? [];
		const values = (name: string) => data.find((d) => d.name === name)?.values ?? [];
		expect(values("data-variant")).toEqual(expect.arrayContaining(["cover", "split"]));
		expect(values("data-tone")).toEqual(expect.arrayContaining(["brand", "media", "muted"]));
	});

	it("documents the reveal class and its two knobs as stable", () => {
		const s = sheet("styles/static-reveal.css");
		expect(s?.parts).toContainEqual({ name: "ca-mk-reveal", stable: true });
		expect(s?.variables).toEqual(
			expect.arrayContaining(["--ca-mk-reveal-range", "--ca-mk-reveal-shift"])
		);
		// The keyframes name is internal: a reveal is restyled through the knobs, not by redefining it.
		expect(s?.parts.map((p) => p.name)).not.toContain("ca-mk-reveal-in");
	});

	it("documents the page prose hooks: split with sticky media, lead, card lists, steps", () => {
		const s = sheet("styles/static.css");
		const names = s?.parts.filter((p) => p.stable).map((p) => p.name) ?? [];
		expect(names).toEqual(expect.arrayContaining(["ca-mk-split", "ca-mk-split__media"]));
		const values = (name: string) => s?.data.find((d) => d.name === name)?.values;
		expect(values("data-lead")).toEqual([]);
		expect(values("data-steps")).toEqual([]);
		expect(values("data-lists")).toEqual(["cards"]);
		expect(values("data-media")).toEqual(expect.arrayContaining(["end"]));
	});

	it("leaves public theme tokens to tokens.json", () => {
		expect(sheet("styles/materials.css")?.variables ?? []).not.toContain("--ca-surface-base");
	});
});
