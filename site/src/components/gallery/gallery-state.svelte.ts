import * as cards from "~/lib/gallery-card";
import type { GalleryStart } from "~/lib/gallery-card";
import * as index from "../../../../packages/ui/scripts/index-search";

/** The cards on screen. The rest of them is fetched the first time a search, a filter or a scroll needs it. */
export class GalleryState {
	#start: GalleryStart;
	#loading: Promise<void> | undefined;
	#records = $state.raw<cards.GalleryRecord[] | null>(null);
	#limit = $state(cards.PAGE);
	ask = $state.raw<cards.GalleryQuery>({ query: "", filters: {}, group: "all" });
	/** How many cards of the list come before the first one shown. */
	from = $state(0);
	failed = $state(false);
	waiting = $state(false);

	#haystacks = $derived(new Map(this.#records?.map((r) => [r.id, index.haystack(r)])));
	#found = $derived(this.#records && cards.findCards(this.#records, this.ask, this.#haystacks));
	#visible = $derived.by(() => this.#found?.visible ?? this.#start.cards);
	#demos = $derived(this.#records?.filter((r) => !r.route));
	cards = $derived(this.#visible.slice(this.from, this.from + this.#limit));
	total = $derived.by(() => (this.#found ? this.#visible.length : this.#start.total));
	left = $derived(Math.max(0, this.total - this.from - this.#limit));
	matching = $derived.by(() => this.#found?.matching ?? this.#start.total);
	groups = $derived.by(() => this.#found?.groups ?? this.#start.groups);
	counts = $derived.by(() =>
		this.#demos
			? index.chipCounts(this.#demos, { ...this.ask, haystacks: this.#haystacks })
			: this.#start.counts
	);

	constructor(start: GalleryStart) {
		this.#start = start;
	}

	async #fetch() {
		this.failed = false;
		this.waiting = true;
		try {
			const res = await fetch(cards.GALLERY_DATA);
			if (!res.ok) throw new Error(`${cards.GALLERY_DATA}: ${res.status}`);
			this.#records = await res.json();
		} catch {
			this.failed = true;
			this.#loading = undefined;
		}
		this.waiting = false;
	}
	load = () => (this.#loading ??= this.#fetch());
	card = (id: string) => (this.#records ?? this.#start.cards).find((c) => c.id === id);
	search(next: Partial<cards.GalleryQuery>) {
		this.ask = { ...this.ask, ...next };
		this.from = 0;
		this.#limit = cards.PAGE;
		return this.load();
	}
	more = async () => {
		await this.load();
		if (!this.failed) this.#limit += cards.PAGE;
	};
	earlier = () => {
		this.#limit += Math.min(cards.PAGE, this.from);
		this.from = Math.max(0, this.from - cards.PAGE);
	};
	/** Puts back the cards that were on screen when the visitor left. */
	async show(from: number, count: number) {
		if (from || count > cards.PAGE) await this.load();
		if (this.failed) return;
		this.from = from;
		this.#limit = Math.max(cards.PAGE, count);
	}
	/** Starts the list at the group of cards that holds `id`, so a link far down opens as light as the top. */
	async reveal(id: string) {
		await this.load();
		const at = this.#visible.findIndex((c) => c.id === id);
		this.from = Math.max(0, Math.floor(at / cards.PAGE)) * cards.PAGE;
	}
}
