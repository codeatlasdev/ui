import { describe, expect, it } from "bun:test";
import { parseArgv } from "../../src/cli/main/argv.ts";
import { commandHelp } from "../../src/cli/main/help.ts";
import { SPECS } from "../../src/cli/main/spec/index.ts";

// Every command reads its paths and flags through parseArgv: a flag's value taken as a path would lint or
// rewrite the wrong files (`migrate --from 3 --to 4 src` must touch only src).
describe("codeatlas-ui argv", () => {
	it("separates the command, the paths and the flag values", () => {
		const a = parseArgv(["migrate", "--from", "3", "src", "--write", "--to=4", "lib"]);
		expect(a.cmd).toBe("migrate");
		expect(a.args).toEqual(["src", "lib"]);
		expect([a.flag("from"), a.flag("to")]).toEqual(["3", "4"]);
		expect(a.has("write")).toBe(true);
		expect(a.has("strict")).toBe(false);
		expect(a.problem).toBeUndefined();
	});

	it("reads a list, a repeated flag and a value with = and a colon in it", () => {
		const a = parseArgv(["compare", "http://a", "--viewport", "390,,1280", "http://b"]);
		expect(a.list("viewport")).toEqual(["390", "1280"]);
		expect(a.args).toEqual(["http://a", "http://b"]);
		const headers = parseArgv(["audit", "--header", "A: b=c", "--header=D: e=f"]).all("header");
		expect(headers).toEqual(["A: b=c", "D: e=f"]);
		expect(parseArgv([]).cmd).toBeUndefined();
	});

	it("the same name may be a switch in one command and take a value in another (#2171)", () => {
		expect(parseArgv(["check", "--baseline", "src/a.svelte"]).args).toEqual(["src/a.svelte"]);
		expect(parseArgv(["audit", "--baseline", "b.json", "/"]).args).toEqual(["/"]);
	});

	it("an optional value is the next word, unless that is an option", () => {
		const agents = (...rest: string[]) => parseArgv(["init", "--agents", ...rest]).list("agents");
		expect(agents("claude,omp", "--write")).toEqual(["claude", "omp"]);
		expect(agents("--write")).toBeUndefined();
	});

	it("says what a command does not take, with the nearest option (#2171)", () => {
		const problem = (...argv: string[]) => parseArgv(argv).problem;
		expect(problem("lint", "--ruls", "px")).toBe("unknown option --ruls. Did you mean --rules?");
		expect(problem("lint", "--write")).toBe("unknown option --write.");
		expect(problem("migrate", "--from")).toBe("--from needs a value");
		expect(problem("migrate", "--from", "--write")).toBe("--from needs a value");
		expect(problem("init", "--write=yes")).toBe("--write takes no value");
		expect(problem("init", "app")).toBe(
			'unexpected argument "app". The project directory is --dir app'
		);
	});
});

describe("codeatlas-ui <command> --help (#2171)", () => {
	it("prints every option of the command, and only those", () => {
		for (const [name, { options = {} }] of Object.entries(SPECS)) {
			const listed = commandHelp(name).match(/^ {2}--[a-z-]+/gm) ?? [];
			expect(listed.map((l) => l.trim().slice(2))).toEqual(
				Object.keys(options).map((o) => o.split(" ")[0] as string)
			);
		}
	});
});
