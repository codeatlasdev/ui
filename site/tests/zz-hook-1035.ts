// repro/1035 only (never merged): Chrome tracing of the compositor scheduler on every test, kept only when the
// test times out (/tmp/stacks/<test>.json, uploaded). The impl thread is idle in the freeze, so its scheduler
// state (pending tree, ready to activate, visible, frame sink, deferrals) is flushed even with main blocked.
import { mkdirSync, writeFileSync } from "node:fs";
import { test } from "./fixtures";

const CATEGORIES = [
	"cc",
	"disabled-by-default-cc.debug",
	"disabled-by-default-cc.debug.scheduler",
	"disabled-by-default-cc.debug.scheduler.frames",
	"viz",
	"blink",
	"toplevel",
];
let tracing = false;
test.beforeEach(async ({ browser, page }) => {
	await browser.startTracing(page, { categories: CATEGORIES });
	tracing = true;
});
test.afterEach(async ({ browser, page }, info) => {
	if (!tracing) return;
	tracing = false;
	const timedOut = info.status === "timedOut" || !!process.env.REPRO_SAVE_ALWAYS;
	if (timedOut) info.setTimeout(info.timeout + 180_000);
	const buf = await Promise.race([
		browser.stopTracing(),
		new Promise<null>((r) => setTimeout(() => r(null), 120_000)),
	]);
	if (!timedOut) return;
	mkdirSync("/tmp/stacks", { recursive: true });
	const name = `${info.project.name}-${info.repeatEachIndex}-${info.title.replace(/\W+/g, "_").slice(0, 60)}`;
	writeFileSync(
		`/tmp/stacks/${name}.txt`,
		`${info.title} [${info.project.name}] ${page.url()} trace=${buf ? buf.length : "TIMEOUT"}\n`
	);
	if (buf) writeFileSync(`/tmp/stacks/${name}.json`, buf);
});
