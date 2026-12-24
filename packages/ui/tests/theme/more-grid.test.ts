import { describe, expect, it } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const AppShell = join(import.meta.dir, "../../src/lib/components/AppShell");

describe("built-in More styles (#2529)", () => {
	it("stay inside its dialog, so NavMoreSheet keeps its own grid", () => {
		const css = readFileSync(join(AppShell, "bottom-nav-more.css"), "utf8");
		const loose = css.match(/^\s*\.ca-bottom-nav__more[^{]*\{/gm);
		expect(loose).toBeNull();
	});
});
