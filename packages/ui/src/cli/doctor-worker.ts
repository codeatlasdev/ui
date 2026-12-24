// The `doctor` check of a service worker that also runs under `vite dev` (#2618): a restarting dev server then gets the
// offline page in place of its own error.
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import type { Finding } from "./doctor.ts";

const FILES = [
	"service-worker.ts",
	"service-worker.js",
	"service-worker/index.ts",
	"service-worker/index.js",
];

export function workerFindings(root: string): Finding[] {
	const file = FILES.map((f) => `src/${f}`).find((f) => existsSync(join(root, f)));
	if (!file) return [];
	const source = readFileSync(join(root, file), "utf8");
	// Any mention of the dev flag counts as the app's own guard.
	if (!source.includes("createAppServiceWorker") || /\bDEV\b|\bdev\b/.test(source)) return [];
	return [
		{
			id: "worker-dev",
			level: "warn",
			message:
				"the service worker also answers under vite dev, so a restarting server shows the offline page",
			fix: "if (!import.meta.env.DEV) createAppServiceWorker({ … })",
			file,
		},
	];
}
