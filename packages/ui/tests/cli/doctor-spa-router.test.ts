import { afterAll, describe, expect, it } from "bun:test";
import { type Finding, runDoctor } from "../../src/cli/doctor.ts";
import { project } from "../_helpers/project";
import { cleanTmp } from "../_helpers/tmp";

// #1885: a plain Vite app with a client router but no `setRouter` reloads the document on every kit link.
afterAll(cleanTmp);

const app = (main: string) =>
	project({
		"package.json": JSON.stringify({
			dependencies: { svelte: "^5" },
			devDependencies: { vite: "^8" },
		}),
		"src/main.ts": main,
	});
const ids = (root: string) =>
	(runDoctor(root, { log: () => {} }).findings as Finding[]).map((f) => f.id);

describe("doctor: a router without setRouter (#1885)", () => {
	it("warns when the app routes on the client and never gives the kit its router", () => {
		expect(ids(app(`import { router } from "./lib/router.ts";\nrouter.start();\n`))).toContain(
			"spa-router"
		);
		expect(ids(app(`history.pushState({}, "", "/b");\n`))).toContain("spa-router");
	});

	it("is quiet once setRouter is called, or when the app has no router", () => {
		expect(
			ids(
				app(
					`import { router } from "./lib/router.ts";\nimport { setRouter } from "@codeatlasdev/ui";\nsetRouter({ navigate: router.go });\n`
				)
			)
		).not.toContain("spa-router");
		expect(ids(app(`import { mount } from "svelte";\n`))).not.toContain("spa-router");
	});
});
