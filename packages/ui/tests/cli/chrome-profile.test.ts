import { afterAll, describe, expect, it } from "bun:test";
import { chmodSync, mkdirSync, readdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { cleanTmp, tmpDir } from "../_helpers/tmp";

afterAll(cleanTmp);

const LAUNCH = join(import.meta.dir, "../../src/cli/cdp/launch.ts");
const profiles = (dir: string) => readdirSync(dir).filter((n) => n.startsWith("ca-ui-chrome-"));

/** A browser that starts and never answers, so the run is stopped while its profile exists. */
function setup() {
	const root = tmpDir("ca-launch-");
	const temp = join(root, "tmp");
	mkdirSync(temp);
	const chrome = join(root, "chrome");
	writeFileSync(chrome, "#!/bin/sh\nexec sleep 30\n");
	chmodSync(chrome, 0o755);
	const launch = () =>
		Bun.spawn(
			[
				process.execPath,
				"-e",
				`import { launchChrome } from ${JSON.stringify(LAUNCH)}; launchChrome(${JSON.stringify(chrome)});`,
			],
			{ env: { ...process.env, TMPDIR: temp }, stdout: "ignore", stderr: "ignore" }
		);
	return { temp, launch };
}

async function until(done: () => boolean) {
	// ast-grep-ignore: test-no-real-sleep -- a child process writes the profile: only the platform clock can wait for it.
	for (let i = 0; i < 400 && !done(); i++) await Bun.sleep(5);
}

describe.skipIf(process.platform === "win32")("the Chrome profile of a stopped run (#2761)", () => {
	it("goes with a run stopped by SIGTERM, which still ends by the signal", async () => {
		const { temp, launch } = setup();
		const child = launch();
		await until(() => profiles(temp).length > 0);
		child.kill("SIGTERM");
		await child.exited;
		expect(child.signalCode).toBe("SIGTERM");
		expect(profiles(temp)).toEqual([]);
	});

	it("removes the profile a killed run left, and keeps one in use", async () => {
		const { temp, launch } = setup();
		mkdirSync(join(temp, "ca-ui-chrome-999999999-dead00"));
		mkdirSync(join(temp, `ca-ui-chrome-${process.pid}-live00`));
		const child = launch();
		await until(() => profiles(temp).some((n) => n.includes(`-${child.pid}-`)));
		expect(profiles(temp)).not.toContain("ca-ui-chrome-999999999-dead00");
		expect(profiles(temp)).toContain(`ca-ui-chrome-${process.pid}-live00`);
		child.kill("SIGTERM");
		await child.exited;
	});
});
