// Starts an installed Chrome for one run (#2216).
import { type ChildProcess, spawn } from "node:child_process";
import { mkdtempSync, readdirSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { CdpBrowser } from "./browser.ts";
import { CdpConnection } from "./connection.ts";

const PREFIX = "ca-ui-chrome-";
const SIGNALS = ["SIGINT", "SIGTERM", "SIGHUP"] as const;

const running = (pid: number) => {
	try {
		process.kill(pid, 0);
		return true;
	} catch (e) {
		return (e as NodeJS.ErrnoException).code === "EPERM";
	}
};

/** The profiles of runs that were killed before they could remove their own (their name holds the pid). */
function sweep(temp: string) {
	for (const name of readdirSync(temp)) {
		const pid = name.startsWith(PREFIX) && Number(/^\d+(?=-)/.exec(name.slice(PREFIX.length))?.[0]);
		if (pid && !running(pid)) rmSync(join(temp, name), { recursive: true, force: true });
	}
}

/** Starts `path` headless with a profile of its own, removed when the browser closes. */
export async function launchChrome(path: string): Promise<CdpBrowser> {
	sweep(tmpdir());
	let profile = "";
	// Holds the process once it starts: the listeners below are in place before it.
	const chrome: { child?: ChildProcess } = {};
	const remove = () =>
		profile && rmSync(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 });
	const kill = () => void chrome.child?.kill();
	// A signal (an agent's time limit sends SIGTERM) runs no `exit` listener: remove the profile, then end by it
	// (#2761). Listening starts before the profile exists, so none is left by a signal that comes between.
	const onSignal = (signal: NodeJS.Signals) => {
		chrome.child?.kill("SIGKILL");
		remove();
		release();
		process.kill(process.pid, signal);
	};
	const release = () => {
		process.off("exit", kill);
		for (const s of SIGNALS) process.off(s, onSignal);
	};
	process.once("exit", kill);
	for (const s of SIGNALS) process.once(s, onSignal);
	profile = mkdtempSync(join(tmpdir(), `${PREFIX}${process.pid}-`));
	const started = spawn(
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
	chrome.child = started;
	const exited = new Promise<void>((resolve) => started.once("exit", () => resolve()));
	const stop = async () => {
		started.kill();
		// Not `close`: Chrome's crash handler inherits its stderr and outlives it (#2758).
		await exited;
		started.stderr.destroy();
		release();
		remove();
	};
	let log = "";
	try {
		const url = await new Promise<string>((resolve, reject) => {
			const timer = setTimeout(() => reject(new Error("no answer in 20 s")), 20_000);
			started.once("error", reject);
			started.once("exit", (code) => reject(new Error(`it exited with code ${code}`)));
			started.stderr.on("data", (chunk: Buffer) => {
				log += chunk;
				const m = /DevTools listening on (ws:\S+)/.exec(log);
				if (!m) return;
				clearTimeout(timer);
				resolve(m[1]);
			});
		});
		return new CdpBrowser(await CdpConnection.open(url), stop);
	} catch (e) {
		if (started.pid) await stop();
		else {
			release();
			remove();
		}
		const last = log.trim().split("\n").at(-1);
		throw new Error(`${path} did not start: ${(e as Error).message}${last ? ` (${last})` : ""}`);
	}
}
