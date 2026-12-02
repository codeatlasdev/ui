// The fixture app of `audit.e2e.ts` (#1582): a few static pages with PLANTED defects and an answer key.
// Each defect is the one thing that makes its page fail one rule; the clean page must report nothing at all.

const HEAD = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>fixture</title><style>
:root{color-scheme:light dark}
body{margin:0;padding:16px;font:16px/24px system-ui,sans-serif;background:#fff;color:#111}
@media (prefers-color-scheme:dark){body{background:#111;color:#eee}}
main{max-width:640px;margin:0 auto}
h1{font-size:24px;line-height:32px;margin:0 0 16px}
p{margin:0 0 16px;max-width:60ch}
button,a.btn{display:inline-flex;align-items:center;justify-content:center;min-height:44px;min-width:44px;padding:0 16px;font:inherit;border:1px solid currentColor;border-radius:8px;background:transparent;color:inherit}
</style></head><body><main>`;
const TAIL = "</main></body></html>";
const page = (body: string, extraCss = "") =>
	HEAD.replace("</style>", `${extraCss}</style>`) + body + TAIL;

/** Path -> HTML (200), or a handler for the pages that fail on purpose. */
export const FIXTURE_PAGES: Record<string, string> = {
	"/clean": page(
		`<h1>Orders</h1><p>Nothing here is wrong: a heading, a paragraph of a readable measure and two buttons far enough apart.</p><div style="display:flex;gap:16px"><button>Cancel</button><button>Save</button></div>`
	),
	// target-size: two 16 px buttons 4 px apart: under 24 px and their 24 px circles meet (WCAG 2.5.8). The first
	// carries the place a Svelte dev build records, so the report names `file:line`.
	"/small-target": page(
		`<h1>Orders</h1><p>Two icon buttons are only 16 px.</p><div style="display:flex;gap:4px"><button id="tiny" aria-label="Close" style="min-width:0;min-height:0;width:16px;height:16px;padding:0">x</button><button id="tiny2" aria-label="Pin" style="min-width:0;min-height:0;width:16px;height:16px;padding:0">y</button></div><script>document.getElementById("tiny").__svelte_meta={loc:{file:"src/routes/orders/+page.svelte",line:12,column:2}}</script>`
	),
	// target-size-coarse (#1618): a 36 px button that the page itself grows to 44 px under `(pointer: coarse)`, the way
	// the library does. Under a phone width the audit must judge it with the coarse layout: clean.
	"/coarse-grown": page(
		`<h1>Orders</h1><p>A button that is 36 px for a mouse and 44 px for a finger.</p><button class="grow">Save</button>`,
		`button.grow{min-height:36px;min-width:36px}@media (pointer:coarse){button.grow{min-height:44px;min-width:44px}}`
	),
	// cls: a banner arrives 250 ms after the load and pushes the whole page down.
	"/late-banner": page(
		`<div id="top"></div><h1>Orders</h1><p>This page moves when the banner arrives.</p><div style="height:1200px;background:#e8eefc"></div><script>setTimeout(()=>{const b=document.createElement("div");b.style.cssText="height:200px;background:#f87171";document.getElementById("top").append(b)},250)</script>`
	),
	// reflow: a 600 px wide table-like box does not fit 320 px and scrolls the page sideways.
	"/wide-box": page(
		`<h1>Orders</h1><div id="wide" style="width:600px;height:48px;background:#2563eb;color:#fff;padding:0">A 600 px wide row</div>`
	),
	// tight-stack: three fields of one form glued 2 px apart.
	"/glued-fields": page(
		`<h1>Sign in</h1><form style="max-width:320px"><label style="display:block;margin-bottom:2px">Name<input id="a" style="display:block;width:100%;box-sizing:border-box;height:44px"></label><label style="display:block;margin-bottom:2px">Email<input id="b" style="display:block;width:100%;box-sizing:border-box;height:44px"></label><label style="display:block">Phone<input id="c" style="display:block;width:100%;box-sizing:border-box;height:44px"></label></form>`
	),
	// focus-after-tap: activating the button hands focus to the page body.
	"/focus-drop": page(`<h1>Orders</h1><button id="drop" onclick="this.blur()">Refresh</button>`),
	// A control that navigates (#1620): the first button leaves for another document, the second drops focus, and the
	// fields below are glued. The tap check must not take the page with it: the glued fields and the dropped focus
	// are both judged on this page.
	"/tap-navigates": page(
		`<h1>Orders</h1><button id="go" onclick="location.href='/clean'">Open</button><button id="drop" onclick="this.blur()">Refresh</button><form style="max-width:320px;margin-top:16px"><label style="display:block;margin-bottom:2px">Name<input style="display:block;width:100%;box-sizing:border-box;height:44px"></label><label style="display:block;margin-bottom:2px">Email<input style="display:block;width:100%;box-sizing:border-box;height:44px"></label><label style="display:block">Phone<input style="display:block;width:100%;box-sizing:border-box;height:44px"></label></form>`
	),
};

/** The answer key: the rules each page of {@link FIXTURE_PAGES} must report, and nothing else. */
export const ANSWER_KEY: Record<string, string[]> = {
	"/clean": [],
	"/small-target": ["target-size"],
	"/coarse-grown": [],
	"/wide-box": ["reflow-320"],
	"/glued-fields": ["tight-stack"],
	"/focus-drop": ["focus-after-tap"],
	"/tap-navigates": ["focus-after-tap", "tight-stack"],
	"/late-banner": ["cls"],
};

/** Serves the fixture app. `/boom` answers 500 with a body that looks like a page, `/hang` never answers, anything else is 404. */
export function serveFixtureApp(): { url: string; stop(): void } {
	const holds: (() => void)[] = [];
	const server = Bun.serve({
		port: 0,
		idleTimeout: 0,
		fetch(req) {
			const { pathname } = new URL(req.url);
			const html = FIXTURE_PAGES[pathname];
			if (html) return new Response(html, { headers: { "content-type": "text/html" } });
			if (pathname === "/boom")
				return new Response(page("<h1>Internal Server Error</h1><p>Something broke.</p>"), {
					status: 500,
					headers: { "content-type": "text/html" },
				});
			if (pathname === "/hang")
				return new Response(
					new ReadableStream({
						start(c) {
							holds.push(() => c.close());
						},
					}),
					{ headers: { "content-type": "text/html" } }
				);
			return new Response("not found", { status: 404 });
		},
	});
	return {
		url: `http://localhost:${server.port}`,
		stop() {
			for (const release of holds)
				try {
					release();
				} catch {} // the client already gave up on it
			server.stop(true);
		},
	};
}
