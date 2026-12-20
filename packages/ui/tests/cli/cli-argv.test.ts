import { describe, expect, it } from "bun:test";
import { parseArgv } from "../../src/cli/main/argv.ts";

// Every command reads its paths and flags through parseArgv: a flag's value taken as a path would lint or
// rewrite the wrong files (`migrate --from 3 --to 4 src` must touch only src).
describe("codeatlas-ui argv", () => {
	it("separates the command, the paths and the flag values", () => {
		const a = parseArgv(["migrate", "--from", "3", "src", "--write", "--to", "4", "lib"]);
		expect(a.cmd).toBe("migrate");
		expect(a.args).toEqual(["src", "lib"]);
		expect(a.flag("from")).toBe("3");
		expect(a.has("write")).toBe(true);
		expect(a.has("strict")).toBe(false);
	});

	it("reads a list flag and leaves a boolean flag's neighbour a path", () => {
		const a = parseArgv([
			"compare",
			"http://a",
			"--viewport",
			"390,,1280",
			"--changed",
			"http://b",
		]);
		expect(a.list("viewport")).toEqual(["390", "1280"]);
		expect(a.args).toEqual(["http://a", "http://b"]);
		expect(parseArgv([]).cmd).toBeUndefined();
	});
});
