import { afterAll, describe, expect, it } from "bun:test";
import { join } from "node:path";
import { fixesOf, installedVersion, type Releases } from "../../src/cli/issue-fixes.ts";
import { findMarkers } from "../../src/cli/markers.ts";
import { runWorkarounds } from "../../src/cli/workarounds.ts";
import { project } from "../_helpers/project";
import { cleanTmp } from "../_helpers/tmp";

afterAll(cleanTmp);

const release = (version: string, ...entries: string[]) =>
	`# @codeatlasdev/ui ${version}\n\n## In short\n\n1. Something (#30).\n\n## Changesets\n\n### Minor Changes\n\n${entries.join("\n")}\n`;
const ROUND = '`IconButton shape="round"` (#30): the button is a circle.';
const V510 = release(
	"5.1.0",
	`- c987903: ${ROUND}\n  \n  It keeps its fill while open.\n  \n  \`Tabs\` keeps focus (#40, #41).`,
	"- 0a1b2c3: Unrelated (#301).",
	"- 1b2c3d4: `Strip` takes two props (#50). Now:\n  - `scale` scales.\n  - `axis` shares.\n  \n  The defaults stay."
);
const LOCAL: Releases = {
	versions: ["5.0.0", "4.6.0"],
	releases: { "5.0.0": release("5.0.0", "- abc1234: Old (#12)."), "4.6.0": "" },
};
/** The site's changelog files and GitHub, as the command asks them. */
const web = (states: Record<string, string> = {}) => {
	const asked: string[] = [];
	const f = async (url: string) => {
		asked.push(url);
		if (url.endsWith("/llms/changelog.txt"))
			return new Response("# Changelog\n\n## 5.1.0: Title\n\n## 5.0.0 (2026-12-04): Old\n");
		if (url.endsWith("/llms/changelog/5.1.0.txt")) return new Response(V510);
		const state = states[url.split("/").pop() ?? ""];
		return new Response(JSON.stringify({ state }), { status: state ? 200 : 404 });
	};
	return { asked, fetch: f as unknown as typeof fetch };
};

describe("fixesOf: the release notes that cite an issue (#2233)", () => {
	it("reads the installed notes offline, and asks the site only for what they do not have", async () => {
		const { asked, fetch } = web();
		const old = await fixesOf([12], LOCAL, fetch);
		expect(old.found.get(12)).toEqual({ releasedIn: "5.0.0", notes: ["Old (#12)."] });
		expect(asked).toEqual([]);
		const { found, versions } = await fixesOf([12, 30, 40, 99], LOCAL, fetch);
		expect(versions[0]).toBe("5.1.0");
		// The paragraph that cites it, without the commit; never #301 for #30, nor the "In short" copy.
		expect(found.get(30)).toEqual({ releasedIn: "5.1.0", notes: [ROUND] });
		expect(found.get(40)?.notes).toEqual(["`Tabs` keeps focus (#40, #41)."]);
		expect(found.has(99)).toBe(false);
		// A sentence that opens a list brings the list.
		expect((await fixesOf([50], LOCAL, fetch)).found.get(50)?.notes).toEqual([
			"`Strip` takes two props (#50). Now: - `scale` scales. - `axis` shares.",
		]);
	});

	it("says so when the newer releases cannot be read", async () => {
		const offline = (async () => {
			throw new Error("offline");
		}) as unknown as typeof fetch;
		expect(await fixesOf([30], LOCAL, offline)).toMatchObject({ complete: false });
	});
});

describe("workarounds: which release has the fix, and what it says (#2233, #2193)", () => {
	const app = (version: string) =>
		project({
			"node_modules/@codeatlasdev/ui/package.json": JSON.stringify({ version }),
			"apps/site/src/a.ts":
				"// ca-ui-workaround(#30): square\n// ca-ui-workaround(#12): old\n// ca-ui-workaround(#99): gone\n// ca-ui-workaround(#41): still open\n",
		});
	const run = async (version: string, opts: { json?: boolean; closedIn?: string } = {}) => {
		const lines: string[] = [];
		const errors: string[] = [];
		const { fetch } = web({ 30: "closed", 12: "closed", 99: "closed", 41: "open" });
		const cwd = join(app(version), "apps/site");
		const code = await runWorkarounds(["src"], {
			cwd,
			fetch,
			releases: LOCAL,
			log: (l) => lines.push(l),
			err: (l) => errors.push(l),
			...opts,
		});
		return { code, text: lines.join("\n"), error: errors.join("\n") };
	};

	it("tells an app that is behind which version to take", async () => {
		const { text } = await run("5.0.0");
		expect(text).toMatch(/a\.ts:1 +#30 +closed, fixed in 5\.1\.0, you have 5\.0\.0 +square/);
		expect(text).toMatch(/#12 +closed, in 5\.0\.0 /);
		expect(text).toMatch(/#99 +closed, in no release note yet/);
		expect(text).toMatch(/#41 +open /);
		expect(text).toContain("1 can go now, 1 after an update to 5.1.0");
	});

	it("shows what replaces the workaround once the app has the version", async () => {
		const { text } = await run("5.1.0");
		expect(text).toMatch(/#30 +closed, in 5\.1\.0 +square/);
		expect(text).toContain(`#30 in 5.1.0\n  ${ROUND}`);
	});

	it("gives a script the version and the notes", async () => {
		const { markers, installed } = JSON.parse((await run("5.0.0", { json: true })).text);
		expect(installed).toBe("5.0.0");
		expect(markers[0]).toMatchObject({ issue: 30, releasedIn: "5.1.0", notes: [ROUND] });
		expect(markers[2]).toMatchObject({ issue: 99, notes: [] });
		expect(markers[2]).not.toHaveProperty("releasedIn");
	});

	it("--closed-in lists only the markers that version makes unnecessary", async () => {
		const issues = async (closedIn: string) =>
			JSON.parse((await run("5.0.0", { json: true, closedIn })).text).markers.map(
				(m: { issue: number }) => m.issue
			);
		expect(await issues("5.1.0")).toEqual([30, 12]);
		expect(await issues("5.0.0")).toEqual([12]);
		const wrong = await run("5.0.0", { closedIn: "9.9.9" });
		expect(wrong.code).toBe(1);
		expect(wrong.error).toContain("no release 9.9.9");
		expect(wrong.text).toBe("");
	});
});

describe("the installed version and the marker's reason (#2233)", () => {
	it("is the one hoisted above the app, or none", () => {
		const root = project({
			"node_modules/@codeatlasdev/ui/package.json": '{"version":"5.0.0"}',
			"apps/a/x.ts": "",
		});
		expect(installedVersion(join(root, "apps/a"))).toBe("5.0.0");
		expect(installedVersion(project({ "x.ts": "" }))).toBeUndefined();
	});

	it.each([
		[
			"ca-ui-workaround(pending:my-slug): the bar is 48px (200% text) here",
			"my-slug: the bar is 48px (200% text) here",
		],
		[
			"ca-ui-workaround(pending: label (the bold one) is not a part)",
			"label (the bold one) is not a part",
		],
		["ca-ui-workaround(pending: label (the bold one) is cut) */", "label (the bold one) is cut"],
	])("reads %s", (line, reason) => {
		expect(findMarkers(`// ${line}`)).toEqual([{ line: 1, issue: null, reason }]);
	});
});
