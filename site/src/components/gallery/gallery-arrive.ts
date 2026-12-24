// Opens /gallery/ at what its address and history entry ask for. The head of the page hid it (`waitScript`): it shows
// again only once it is there.
import { tick } from "svelte";
import { arrive, HASH_CARD, keptPlace, returnTo } from "~/lib/gallery-place";
import { parseFilters } from "../../../../packages/ui/scripts/index-search";
import type { GalleryState } from "./gallery-state.svelte";
import { parsePicks } from "./picks";

export async function openAt(
	g: GalleryState,
	params: URLSearchParams,
	groups: string[],
	onpicks: (ids: string[]) => void
) {
	const query = params.get("q") ?? "";
	const group = groups.find((name) => name === params.get("group"));
	const filters = parseFilters(params);
	const searched = !!(query || group || Object.keys(filters).length);
	const pick = params.get("pick");
	const place = keptPlace();
	try {
		if (searched) await g.search({ query, filters, group: group ?? "all" });
		let picks: string[] = [];
		if (pick) {
			await g.load();
			picks = parsePicks(pick, { has: (id) => !!g.card(id) });
			onpicks(picks);
		}
		const hash = location.hash.match(HASH_CARD)?.[1];
		const wanted = hash ?? (location.hash ? undefined : [...picks].sort()[0]);
		if (place) await g.show(place.from, place.count);
		else if (wanted && !document.getElementById(wanted)) await g.reveal(wanted);
		await tick();
		const go = () => {
			if (place) return returnTo(place);
			const card = wanted ? document.getElementById(wanted) : null;
			if (card) card.scrollIntoView({ block: "center", behavior: "instant" });
			// A link that asks for a search or a filter is about the demos, which come after the list of components.
			else if (!location.hash && (searched || pick))
				document.getElementById("demos")?.scrollIntoView({ behavior: "instant" });
		};
		go();
		// A phone sizes the cards as they near the screen, so the first move can land short.
		await new Promise(requestAnimationFrame);
		go();
	} finally {
		arrive();
	}
}
