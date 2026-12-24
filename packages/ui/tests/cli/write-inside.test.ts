import { afterAll, describe, expect, it } from "bun:test";
import { mkdirSync, readFileSync, symlinkSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { initAgents } from "../../src/cli/agents/index.ts";
import { writeBaseline } from "../../src/cli/check/baseline.ts";
import { spillTo } from "../../src/cli/check/spill.ts";
import { writeStop } from "../../src/cli/check/stop.ts";
import { walkFiles, writeInside } from "../../src/cli/paths.ts";
import { cleanTmp, tmpDir } from "../_helpers/tmp";

afterAll(cleanTmp);

/** A project with links a repository could commit: some leave it, some stay. */
function project() {
	const home = tmpDir("ca-links-");
	const root = join(home, "app");
	mkdirSync(join(root, ".codeatlas"), { recursive: true });
	mkdirSync(join(root, "real"));
	writeFileSync(join(home, "rc"), "mine");
	return { home, root, rc: join(home, "rc") };
}
const empty = { version: 1 as const, createdAt: "", findings: {}, errors: {} };

describe("writes do not leave the project through a link", () => {
	it("refuses a linked file, a dangling one and a linked folder", () => {
		const { home, root, rc } = project();
		symlinkSync(rc, join(root, ".codeatlas/check-baseline.json"));
		symlinkSync("../../new", join(root, ".codeatlas/check-stop.json"));
		symlinkSync(home, join(root, "out"));
		expect(() => writeBaseline(root, empty)).toThrow("link");
		writeStop(root, { rounds: 1, at: 0 });
		expect(() => writeInside(root, "out/rc", "x")).toThrow("link");
		expect(readFileSync(rc, "utf8")).toBe("mine");
		expect(() => readFileSync(join(home, "new"))).toThrow();
	});

	it("keeps links inside the root, a linked root and a repository's sibling", () => {
		const { home, root } = project();
		symlinkSync("real", join(root, "alias"));
		symlinkSync(root, join(home, "via"));
		writeInside(join(home, "via"), "alias/a", "1");
		expect(readFileSync(join(root, "real/a"), "utf8")).toBe("1");
		mkdirSync(join(home, ".git"));
		symlinkSync("../rc", join(root, "shared"));
		writeInside(root, "shared", "2");
		expect(readFileSync(join(home, "rc"), "utf8")).toBe("2");
		symlinkSync("../.git", join(root, "git"));
		expect(() => writeInside(root, "git/config", "x")).toThrow("link");
	});

	it("init --agents refuses a linked config", () => {
		const { root, rc } = project();
		symlinkSync(rc, join(root, "AGENTS.md"));
		expect(() => initAgents(root, { agents: ["codex"], write: true, log: () => {} })).toThrow(
			"link"
		);
		expect(readFileSync(rc, "utf8")).toBe("mine");
	});

	it("walkFiles stays inside the root", () => {
		const { home, root } = project();
		writeFileSync(join(root, "real/a"), "");
		symlinkSync(home, join(root, "up"));
		symlinkSync(join(home, "rc"), join(root, "rc"));
		symlinkSync("real", join(root, "alias"));
		const found = walkFiles(root).map((f) => f.slice(root.length + 1));
		expect(found).toEqual(["alias/a", "real/a"]);
	});

	it("the spill folder is not one another user can predict", () => {
		const { root } = project();
		const a = spillTo(root)("x");
		expect(spillTo(root)("y")).not.toBe(a);
		expect(readFileSync(a, "utf8")).toBe("x\n");
	});
});
