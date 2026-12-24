/** `lint:literals` also holds the library's CSS to tokens and named variables for type, motion, strength and size. */
import { describe, expect, it } from "bun:test";
import { writtenValues } from "../../../../scripts/lint/css-values.ts";

const kinds = (css: string) => writtenValues("a.css", css).map((v) => v.kind);

describe("written-out CSS values", () => {
	it.each([
		["font-size: 0.8125rem", "type"],
		["font: 500 var(--ca-font-size-caption) / 1.5 var(--ca-font-mono)", "type"],
		["font-weight: 600", "type"],
		["line-height: 1.15", "type"],
		["letter-spacing: 0.04em", "type"],
		["transition: opacity 180ms var(--ca-ease-standard)", "motion"],
		["animation-delay: calc(var(--i) * 150ms)", "motion"],
		["animation: x var(--ca-duration-slow) ease-in-out", "motion"],
		["transition-timing-function: cubic-bezier(0.4, 0, 0.2, 1)", "motion"],
		["z-index: 100", "z-index"],
		["opacity: 0.6", "opacity"],
		["max-width: 20rem", "size"],
		["inline-size: min(100%, 40ch)", "size"],
		["border-radius: 1em 30%", "size"],
		["width: calc(var(--ca-space-unit) * 70)", "size"],
		["box-shadow: 0 0.25rem var(--ca-space-2) var(--ca-scrim-color)", "size"],
	] as const)("fails %s", (decl, kind) => {
		expect(kinds(`.ca-a { ${decl}; }`)).toEqual([kind]);
	});

	it.each([
		"font-size: var(--ca-a-size, 0.8125rem)",
		"font-size: max(var(--ca-zoom-floor), 1em)",
		"line-height: 1",
		"transition: opacity var(--ca-duration-fast) linear",
		"transition-duration: 0.001ms !important",
		"z-index: 3",
		"opacity: 0",
		"width: calc(100vw - 2 * var(--ca-space-4))",
		"height: 1.25em",
		"border-radius: 50%",
		"background: color-mix(in oklab, var(--ca-brand-main) 12%, transparent)",
		"--ca-a-width: 20rem",
	])("passes %s", (decl) => {
		expect(kinds(`.ca-a { ${decl}; }`)).toEqual([]);
	});

	it("reads a component's style block, and leaves keyframes and queries alone", () => {
		const src = `<style>
			@keyframes ca-a { 50% { opacity: 0.4; } }
			@media (min-width: 900px) { .ca-a { opacity: 0.5; } }
		</style>`;
		expect(writtenValues("A.svelte", src)).toEqual([
			{ kind: "opacity", line: 3, decl: "opacity: 0.5" },
		]);
	});
});
