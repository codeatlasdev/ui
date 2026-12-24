import { describe, expect, it } from "bun:test";
import { readFileSync } from "node:fs";
import {
	behaviourSection,
	changelogSection,
	checkTag,
	GITHUB_BODY_MAX,
	nextVersion,
	releaseNotes,
	versionSteps,
} from "../../../../scripts/release/release-meta.ts";

describe("release tag", () => {
	it("stable goes to latest, prerelease to its id", () => {
		expect(checkTag("@codeatlasdev/ui@2.4.0", "2.4.0")).toEqual({
			version: "2.4.0",
			channel: "latest",
		});
		expect(checkTag("@codeatlasdev/ui@2.4.0-beta.3", "2.4.0-beta.3").channel).toBe("beta");
	});
	it("a build of main without a tag goes to `next` (#2193)", () => {
		expect(nextVersion("5.2.0-next.20261222120000")).toEqual({
			version: "5.2.0-next.20261222120000",
			channel: "next",
		});
		// Nothing pending, so nothing was stamped: never publish the stable version under `next`.
		expect(() => nextVersion("5.1.0")).toThrow("no pending changesets");
	});
	it("rejects a tag that is not the package version", () => {
		expect(() => checkTag("@codeatlasdev/ui@2.4.1", "2.4.0")).toThrow("!= packages/ui version");
	});
	it("rejects malformed tags", () => {
		for (const t of [
			"v2.4.0",
			"@codeatlasdev/ui@2.4",
			"@codeatlasdev/ui@2.4.0-beta",
			"@codeatlasdev/ui@2.4.0-1",
		]) {
			expect(() => checkTag(t, "2.4.0")).toThrow("is not");
		}
	});
});

describe("changelog section", () => {
	const log = "# @codeatlasdev/ui\n\n## 2.4.0\n\n### Minor Changes\n\n- new\n\n## 2.3.1\n\n- old\n";
	it("returns only that version's body", () => {
		expect(changelogSection(log, "2.4.0")).toBe("### Minor Changes\n\n- new");
		expect(changelogSection(log, "2.3.1")).toBe("- old");
	});
	it("points to the file when the version is missing", () => {
		expect(changelogSection(log, "9.9.9")).toBe("See packages/ui/CHANGELOG.md.");
	});
});

// #1773: the 5.0.0 Release failed with HTTP 422 (body over 125,000 characters): its section of the CHANGELOG alone
// was 190,094. The body is cut at a whole line, says so, and keeps the links, the install line and the thanks.
describe("release notes", () => {
	const changelog = readFileSync(new URL("../../CHANGELOG.md", import.meta.url), "utf8");
	it("the 5.0.0 notes fit the GitHub limit and point to the full list", () => {
		const body = releaseNotes(changelogSection(changelog, "5.0.0"), "5.0.0");
		expect(body.length).toBeLessThanOrEqual(GITHUB_BODY_MAX);
		expect(body).toContain("https://ui.codeatlas.com.br/changelog/5.0.0/");
		expect(body).toContain("bun add @codeatlasdev/ui@5.0.0");
		expect(body).toContain("## Special thanks");
		// cut at a line: no half bullet before the notice
		const cut = body.split("\n\n…")[0];
		expect(changelogSection(changelog, "5.0.0").startsWith(cut)).toBe(true);
	});
	it("a section that fits is kept whole", () => {
		const body = releaseNotes("### Minor Changes\n\n- new", "2.4.0");
		expect(body).toStartWith("### Minor Changes\n\n- new\n\n## Install");
		expect(body).not.toContain("…");
	});
});

describe("version steps", () => {
	const steps = versionSteps().map((c) => c.join(" "));
	it("the version script is changeset version", () => {
		const pkg = JSON.parse(
			readFileSync(new URL("../../../../package.json", import.meta.url), "utf8")
		);
		expect(pkg.scripts.version).toStartWith("changeset version");
	});
	it("regenerates the version-stamped catalog files after changeset version", () => {
		const bump = steps.indexOf("bun run version");
		const manifest = steps.findIndex((c) => c.includes("manifest -- --skill"));
		expect(bump).toBeGreaterThanOrEqual(0);
		expect(manifest).toBeGreaterThan(bump);
	});
});

describe("release notes of a minor", () => {
	it("lists the behaviour changes first, the date fields at the top", () => {
		const body = behaviourSection("5.3.0");
		expect(body).toStartWith("## Behaviour changes\n\n- `v5-date-fields-chosen-locale`");
		expect(behaviourSection("5.2.0")).toBe("");
	});
});
