// What `audit_screen` takes: the inputs of `codeatlas-ui audit`.
import { z } from "zod";
import { OPT_IN_DETECTORS } from "../../../lib/testing/detectors/opt-in.ts";
import { AUDIT_OPT_IN } from "../../audit/scheme-flash.ts";

export const AUDIT_INPUT = {
	url: z
		.string()
		.optional()
		.describe(
			"The dev server. Leave it out in an Atlas project: the URL of the running service of the app is used."
		),
	routes: z.array(z.string()).optional(),
	viewports: z.array(z.number().int().min(200).max(4000)).optional(),
	schemes: z
		.array(z.enum(["light", "dark"]))
		.min(1)
		.optional(),
	browser: z
		.enum(["chromium", "webkit", "both"])
		.optional()
		.describe(
			"The engine (default chromium). `webkit` for an app that ships in WKWebView or Safari."
		),
	storageState: z
		.string()
		.optional()
		.describe(
			"A Playwright storage state file (path in the project) every page starts with: a signed-in session."
		),
	headers: z
		.record(z.string(), z.string())
		.optional()
		.describe(
			'Extra headers on every request to the audited origin, e.g. { "X-Forwarded-For": "10.0.0.1" } for a proxy.'
		),
	login: z
		.string()
		.optional()
		.describe(
			"Not accepted here (it imports a module): `codeatlas-ui audit --login <file>`, or pass `storageState`."
		),
	setup: z
		.string()
		.optional()
		.describe("Not accepted here (it imports a module): `codeatlas-ui audit --setup <file>`."),
	cdp: z
		.string()
		.optional()
		.describe(
			"Attach to a browser on this machine started with --remote-debugging-port, e.g. http://127.0.0.1:9222. The audit opens pages of its own."
		),
	chrome: z
		.string()
		.optional()
		.describe(
			"Not accepted here (it starts a program): `codeatlas-ui audit --chrome`, or CHROME_PATH."
		),
	runtimeAllow: z
		.array(z.string())
		.optional()
		.describe(
			"Runtime findings (uncaught error, console error or warning, failed request to the app) whose message contains one of these are not reported."
		),
	detectors: z
		.array(z.enum([...OPT_IN_DETECTORS, ...AUDIT_OPT_IN]))
		.optional()
		.describe(
			"Opt-in detectors to run as well: content no scroll reaches, a fixed bar painted over, focus after Escape, scroll jank."
		),
	tap: z
		.boolean()
		.optional()
		.describe(
			"Press a few buttons to check that focus stays on them (`focus-after-tap`). Off by default: it acts on the running app. Never presses one in a form or that deletes, and stops every request that writes; a native bridge or a WebSocket it cannot stop."
		),
};
