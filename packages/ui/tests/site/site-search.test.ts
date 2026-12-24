import { describe, expect, it } from "bun:test";
import { Glob, YAML } from "bun";
import { buildSearchIndex } from "../../../../site/src/lib/search-index.ts";
import { SEARCH_WORDS } from "../../../../site/src/lib/search-words.ts";
import { searchDocs } from "../../src/lib/components/Docs/search.js";

const DOCS = new URL("../../../../site/src/content/docs/", import.meta.url).pathname;

const docs = await Promise.all(
	[...new Glob("**/*.mdx").scanSync(DOCS)].map(async (file) => {
		const [, front, ...body] = (await Bun.file(DOCS + file).text()).split(/^---$/m);
		const id = file.replace(/(\/index)?\.mdx$/, "");
		return { id, data: YAML.parse(front ?? "") as never, body: body.join("---") };
	})
);
const index = buildSearchIndex(docs);

const THEMING = "/docs/getting-started/theming/";
const SIGN_IN = "/gallery/page-auth-sign-in/";
const doc = (id: string) => `/docs/${id}/`;
const BEFORE = doc("getting-started/before-you-choose");
const COMPARE = doc("getting-started/compare");

/** What a newcomer types, and the page or section that must be among the first three results. */
const QUERIES: [string, string][] = [
	["login page", SIGN_IN],
	["login", SIGN_IN],
	["sign in", SIGN_IN],
	["sign-in template", SIGN_IN],
	["change colors", THEMING],
	["colour", THEMING],
	["primary color", THEMING],
	["brand color", THEMING],
	["dark mode", THEMING],
	["tree shaking", "/docs/getting-started/performance/"],
	["bundle size", "/docs/getting-started/performance/"],
	["is it accessible", "/docs/getting-started/accessibility/"],
	["testing", "/docs/getting-started/component-tests/"],
	["install", "/docs/getting-started/installation/"],
	["doctor", "/docs/getting-started/command-line/"],
	["virtualize", "/docs/display/data-table-large/"],
	["translate", "/docs/getting-started/i18n/"],
	["table", "/docs/display/data-table/"],
	["date picker", "/docs/inputs/date-picker/"],
	["confirm a delete", "/docs/feedback/alert-dialog/"],
	["server errors in a form", "/docs/inputs/use-form/"],
	["tailwind", "/docs/getting-started/migrate-react/"],
	["astro", "/docs/getting-started/astro/"],
	["dashboard", "/gallery/page-app-dashboard/"],
	["license", `${BEFORE}#what-is-the-licence`],
	["licence", `${BEFORE}#what-is-the-licence`],
	["price", `${BEFORE}#what-is-the-licence`],
	["how much does it weigh", `${BEFORE}#what-does-it-weigh`],
	["weight", `${BEFORE}#what-does-it-weigh`],
	["size", `${BEFORE}#what-does-it-weigh`],
	["bundle", `${BEFORE}#what-does-it-weigh`],
	["night mode", `${THEMING}#schemes`],
	["dark mode", `${THEMING}#schemes`],
	["browser support", `${BEFORE}#which-browsers-work`],
	["support", `${BEFORE}#what-is-supported`],
	["tailwind", `${BEFORE}#do-i-need-tailwind-does-it-work-with-it`],
	["vs", COMPARE],
	["vs shadcn", COMPARE],
	["shadcn svelte", COMPARE],
	["alternative", COMPARE],
	["comparison", COMPARE],
	["react", doc("getting-started/migrate-react")],
	["i18n", doc("getting-started/i18n")],
	["translation", doc("getting-started/i18n")],
	["modal", doc("feedback/dialog")],
	["dialog", doc("feedback/dialog")],
	["dropdown", doc("inputs/select")],
	["select", doc("inputs/select")],
	["menu", doc("navigation/menu")],
	["toast", doc("feedback/toast")],
	["snackbar", doc("feedback/toast")],
	["notification", doc("feedback/toast")],
	["autocomplete", doc("inputs/combobox")],
	["combobox", doc("inputs/combobox")],
	["spinner", doc("feedback/spinner")],
	["loading", doc("feedback/spinner")],
	["date range", doc("inputs/date-picker")],
	["file upload", doc("inputs/file-upload")],
	["grid", doc("display/data-table")],
	["sidebar", doc("layout/app-shell")],
];

/** What people type, and the page that must be first. */
const FIRST: [string, string][] = [
	["font", doc("foundation/typography")],
	["theme not working", `${THEMING}#cascade-and-overriding-tokens`],
	["toast position", `${doc("feedback/toast")}#position-and-limit`],
	["change color", THEMING],
	["dark mode", `${THEMING}#schemes`],
	["validate form", doc("inputs/use-form")],
	["table filter", doc("display/data-table-url")],
	["botao", doc("inputs/button")],
	["formulario", doc("layout/form-page")],
	["tabela", doc("display/data-table")],
	["navbar", doc("navigation/app-bar")],
	["top bar", doc("navigation/app-bar")],
	["hamburger", doc("navigation/drawer")],
	["verification code", doc("inputs/pin-input")],
	["otp", doc("inputs/pin-input")],
	["input otp", doc("inputs/pin-input")],
	["tree", doc("navigation/tree-view")],
];

describe("site search in the words people use (#2800)", () => {
	it.each(QUERIES)("%s", (query, place) => {
		const top = searchDocs(index, query)
			.slice(0, 3)
			.map((r) => (place.includes("#") ? r.href : r.href.split("#")[0]));
		expect(top).toContain(place);
	});

	it.each([
		["slect", doc("inputs/select")],
		["remove rounded corners", `${THEMING}#options`],
		["send a notification", doc("feedback/toast")],
		["server side rendering", doc("getting-started/sveltekit-setup")],
		["right to left", doc("getting-started/i18n")],
		["logout", doc("layout/account-menu")],
		...FIRST,
	])("opens with %s on the right place", (query, place) => {
		expect(searchDocs(index, query)[0]?.href).toBe(place);
	});

	it("answers a keystroke with a typo quickly", () => {
		searchDocs(index, "slect");
		// The best of five new typos: another process on the machine slows one of them, slow code slows them all.
		const times = ["dashbord sidebr", "calender", "tolltip", "buton", "acordion"].map((typo) => {
			const from = performance.now();
			searchDocs(index, typo);
			return performance.now() - from;
		});
		// 12 ms here is 50 ms on a processor four times slower.
		expect(Math.min(...times)).toBeLessThan(12);
	});

	it("puts a page first when its own name is typed", () => {
		// Two pages may share a name: either of them answers it.
		const missed = index
			.filter((e) => e.href.startsWith("/docs/"))
			.filter((e) => {
				const first = searchDocs(index, e.title)[0]?.href.split("#")[0];
				return index.find((other) => other.href === first)?.title !== e.title;
			})
			.map((e) => e.title);
		expect(missed).toEqual([]);
	});

	it("lists words only for places that exist", () => {
		const places = new Set(
			docs.flatMap(({ id }, i) => [id, ...(index[i]?.headings ?? []).map((h) => `${id}#${h.id}`)])
		);
		const lost = Object.keys(SEARCH_WORDS).filter((k) => k.includes("/") && !places.has(k));
		expect(lost).toEqual([]);
	});
});
