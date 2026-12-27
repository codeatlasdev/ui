// What the commands that drive a browser, and routes (../browser.ts) take.
import { type CommandSpec, DIR } from "./types.ts";

export const BROWSER_SPECS = {
	audit: {
		about:
			"Render each route at 320 (reflow), 360, 390, 768, 1280 and 1920 px in light and dark, run every detector and print the findings with their rule's Check, Why and Fix. No url in an Atlas project: the dev server Atlas runs. Exit 0 clean, 2 findings, 1 a route did not render. Drives the project's Playwright, else an installed Chrome, Edge or Chromium. `audit compare <a> <b>`: two runs' report.json, the rules that fire more first (exit 2 when one does).",
		args: "[url] [routes...] | compare <a> <b>",
		options: {
			all: "every static route of the app in this folder (see `routes`), and no routes typed; pages with a parameter are listed as skipped",
			"viewports <list>":
				"widths, comma separated (default: 360,390,768,1280,1920; 320 always runs the reflow check)",
			"schemes <list>": "light, dark or both (default: both)",
			"browser <name>":
				"chromium (default), webkit or both: the engine of WKWebView and Safari needs Playwright's WebKit; layout shift is estimated there",
			"format <name>": "text (default), json or sarif (2.1.0)",
			json: "short for --format json",
			sarif: "short for --format sarif",
			"baseline <file>":
				"write the findings to this file when it does not exist; later runs mark the findings it lacks NEW and exit 2 only for those",
			tap: "press a few buttons to check that focus stays on them (`focus-after-tap`): never one in a form or that deletes, and no write reaches the server",
			"no-tap":
				"what the audit does without --tap; accepted so a script written for 5.1 still runs",
			"storage-state <file>":
				"a Playwright storage state every page starts with (a signed-in session)",
			"header <line>": "'Name: value', an extra header on every request; repeat it for more",
			"login <file>":
				"a module whose default export async (page, { url }) signs in once before the routes",
			"setup <file>":
				"a module exporting `init(page)`, run before every load (mock a native bridge), and `states`, [{ name, setup(page) }] audited besides each route",
			"chrome <path>":
				"the Chrome, Edge or Chromium to start (default: CHROME_PATH, else the installed one)",
			"cdp <address>":
				"attach to a running browser (http://127.0.0.1:9222); the audit opens pages of its own and leaves your tabs alone",
			"detectors <list>":
				"the opt-in detectors to run as well (unreachable-content, focus-return, scroll-jank, calm-colour, motion, interaction-shift, scheme-flash); painted-over and unreachable-content always run",
			strict: "exit 2 also for the rules new in 5.3, which only report until 6.0",
			"runtime-allow <text>":
				"do not report a runtime error, console message or failed request that contains this text; repeat it for more",
			"timeout <s>": "one page load (default: 30)",
			"out <dir>":
				"screenshots (top and end of each route, width and scheme) and report.json (default: .cache/codeatlas-ui-audit)",
		},
	},
	compare: {
		cannotRun: 2,
		about:
			"Diff boxes, computed styles and pixels of the same elements on two pages, sorted by deviation. Exit 0 equal, 1 a deviation, 2 could not run.",
		args: "<urlA> <urlB>",
		options: {
			"selector <list>": "CSS selectors, comma separated (default: every [data-testid])",
			"viewport <list>": "widths, comma separated (default: 390,1280)",
			"props <list>":
				"computed style properties, camelCase (default: weight, size, color, padding, margin, radius, gap)",
			"tolerance <px>": "ignore box differences up to this many px (default: 0.5)",
			json: "{ differences }",
		},
	},
	routes: {
		about:
			"The routes of the app: pages, layouts, and the pages a component reaches through imports.",
		options: {
			changed: "only those the changes since git HEAD touch",
			json: "{ routes, notes }",
			"dir <path>": DIR,
		},
	},
	pick: {
		about: "Open the gallery, pick numbered demos, print their ids (e.g. #012 #045) for your AI.",
		args: "[ids...]",
		options: {
			"url <page>": "gallery page to open (default: https://ui.codeatlas.com.br/gallery/)",
			"timeout <s>": "give up after this many seconds (default: 600)",
		},
	},
} satisfies Record<string, CommandSpec>;
