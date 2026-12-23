// Starts an installed Chrome for one run (#2216).
import { spawn } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { CdpBrowser } from "./browser.ts";
import { CdpConnection } from "./connection.ts";

/** Starts `path` headless with a profile of its own, removed when the browser closes. */
export async function launchChrome(path: string): Promise<CdpBrowser> {
	const profile = mkdtempSync(join(tmpdir(), "ca-ui-chrome-"));
	const child = spawn(
		path,
		[
			"--headless=new",
			"--remote-debugging-port=0",
			`--user-data-dir=${profile}`,
			"--no-first-run",
			"--no-default-browser-check",
			"--disable-extensions",
			"--disable-background-networking",
			"--disable-sync",
			"--hide-scrollbars",
			"--mute-audio",
			"--force-color-profile=srgb",
			// Chrome refuses its sandbox to root, which is what a container runs as.
			...(process.getuid?.() === 0 ? ["--no-sandbox"] : []),
			"about:blank",
		],
		{ stdio: ["ignore", "ignore", "pipe"] }
	);
	const kill = () => void child.kill();
	process.once("exit", kill);
	const exited = new Promise<void>((resolve) => child.once("exit", () => resolve()));
	const stop = async () => {
		child.kill();
		// Not `close`: Chrome's crash handler inherits its stderr and outlives it (#2758).
		await exited;
		child.stderr.destroy();
		process.off("exit", kill);
		rmSync(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 });
	};
	let log = "";
	try {
		const url = await new Promise<string>((resolve, reject) => {
			const timer = setTimeout(() => reject(new Error("no answer in 20 s")), 20_000);
			child.once("error", reject);
			child.once("exit", (code) => reject(new Error(`it exited with code ${code}`)));
			child.stderr.on("data", (chunk: Buffer) => {
				log += chunk;
				const m = /DevTools listening on (ws:\S+)/.exec(log);
				if (!m) return;
				clearTimeout(timer);
				resolve(m[1]);
			});
		});
		return new CdpBrowser(await CdpConnection.open(url), stop);
	} catch (e) {
		if (child.pid) await stop();
		else rmSync(profile, { recursive: true, force: true });
		const last = log.trim().split("\n").at(-1);
		throw new Error(`${path} did not start: ${(e as Error).message}${last ? ` (${last})` : ""}`);
	}
}
