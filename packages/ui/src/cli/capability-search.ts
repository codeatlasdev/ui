// Finding an export by what it does (#2439): `search_ui`, `list_components` and `codeatlas-ui component --list` match
// the words of a request against names, aliases, prop and snippet names and their documentation.
import { ALIASES } from "./aliases.ts";

interface Member {
	name: string;
	description?: string;
}

export interface Searchable {
	components: readonly {
		name: string;
		import: string;
		description?: string;
		props: readonly Member[];
		snippets: readonly Member[];
	}[];
	exports: readonly { name: string; import: string; description?: string }[];
}

export interface Hit {
	name: string;
	import: string;
	component: boolean;
	score: number;
	/** The props and snippets the words were found in. */
	uses: string[];
	description?: string;
}

/** What people ask for in words no name or doc of the entry holds. */
const WORDS: Readonly<Record<string, string>> = {
	createResource:
		"load loading data server fetch request error poll polling stop failing retry cache",
	useForm: "save form submit server errors validation mutation",
	createDirtyGuard: "unsaved changes leave leaving ask before discard",
	createEventStream: "live updates server realtime reconnect stream events sse websocket",
	writeUrlState: "url filters kept query search params",
	expectNoA11yViolations: "test component accessibility",
	"testing/bun": "test component bun svelte preload",
	defineTheme: "change brand colors dark light theme",
	DataTable: "bulk select selection rows delete",
	RadioGroup: "radio cards grid options",
	SettingItem: "inset grouped list row",
	SettingGroup: "inset grouped list",
	Alert: "callout tone severity status warning",
	FileUpload: "drop area upload camera paste file",
	VirtualList: "chat scroll follow bottom long list",
	Card: "card close button header actions",
};

/** Entry points that are a way to do something and export no name the manifest lists. */
const ENTRIES = [
	{
		name: "testing/bun",
		import: "@codeatlasdev/ui/testing/bun",
		description: "`bun test` for Svelte components in one line (a preload).",
	},
];

const STOP = new Set(
	"a an and are as at be by do for from how i in into is it my new of on or that the to use with without show kept".split(
		" "
	)
);

/** Lower case words, camelCase split, plural `s` dropped. */
const words = (text: string) =>
	(
		text
			.replace(/([a-z])([A-Z])/g, "$1 $2")
			.toLowerCase()
			.match(/[a-z0-9]+/g) ?? []
	).map((w) => (w.length > 3 ? w.replace(/s$/, "") : w));

const aliasWords = new Map<string, string[]>();
for (const [alias, [target]] of Object.entries(ALIASES))
	aliasWords.set(target, [...(aliasWords.get(target) ?? []), alias, ...words(alias)]);

interface Indexed {
	hit: Omit<Hit, "score" | "uses">;
	/** Word sets with the weight a match in each has. */
	fields: [number, Set<string>][];
	members: { name: string; words: Set<string> }[];
}

const cache = new WeakMap<Searchable, Indexed[]>();

function index(source: Searchable): Indexed[] {
	const known = cache.get(source);
	if (known) return known;
	const one = (
		e: { name: string; import: string; description?: string },
		component: boolean,
		members: readonly Member[]
	): Indexed => ({
		hit: { name: e.name, import: e.import, component, description: e.description },
		fields: [
			[8, new Set(words(WORDS[e.name] ?? ""))],
			[6, new Set(words(`${e.name} ${(aliasWords.get(e.name) ?? []).join(" ")}`))],
			[3, new Set(words(members.map((m) => m.name).join(" ")))],
			[2, new Set(words(`${e.description ?? ""} ${e.import}`))],
			[1, new Set(words(members.map((m) => m.description ?? "").join(" ")))],
		],
		members: members.map((m) => ({ name: m.name, words: new Set(words(m.name)) })),
	});
	const out = [
		...source.components.map((c) => one(c, true, [...c.props, ...c.snippets])),
		...[...source.exports, ...ENTRIES].map((e) => one(e, false, [])),
	];
	cache.set(source, out);
	return out;
}

/** The entries that answer `query`, best first; at least half of its words have to be found. */
export function searchCapability(source: Searchable, query: string, limit = 8): Hit[] {
	const wanted = [...new Set(words(query).filter((w) => !STOP.has(w)))];
	if (!wanted.length) return [];
	const hits: Hit[] = [];
	for (const { hit, fields, members } of index(source)) {
		let score = 0;
		let found = 0;
		for (const word of wanted) {
			const weight = fields.find(([, set]) => set.has(word))?.[0];
			if (!weight) continue;
			score += weight;
			found++;
		}
		if (found * 2 < wanted.length) continue;
		// More of the request answered beats one strong word.
		hits.push({
			...hit,
			score: score * found,
			uses: members.filter((m) => wanted.some((w) => m.words.has(w))).map((m) => m.name),
		});
	}
	return hits.sort((a, b) => b.score - a.score || a.name.length - b.name.length).slice(0, limit);
}

export const hitLine = (h: Hit) =>
	`- ${h.name} (${h.import}${h.component ? "" : ", not a component: get_export"})${h.uses.length ? ` [${h.uses.slice(0, 4).join(", ")}]` : ""}${h.description ? `: ${h.description.split("\n")[0]!.slice(0, 160)}` : ""}`;
