// Previous, next and back of an item page: inside the list the person came from, with the view they chose.
import { onMount } from "svelte";
import { GALLERY_DATA } from "~/lib/gallery-card";
import { filtered, listFrom, walk, WHOLE_LIST } from "~/lib/item-place";

const LIST = "ca-item-list";
/** Set for the one load that replaced another demo, so that the list stays one step back. */
const STEP = "ca-item-step";

const plain = (e: MouseEvent) =>
	!e.defaultPrevented && e.button === 0 && !(e.metaKey || e.ctrlKey || e.shiftKey || e.altKey);

export class Trail {
	list = $state(WHOLE_LIST);
	ids = $state.raw<string[]>([]);
	#id: string;
	#behind = false;

	at = $derived.by(() => this.ids.indexOf(this.#id));
	prev = $derived(this.ids[this.at - 1]);
	next = $derived(this.at < 0 ? undefined : this.ids[this.at + 1]);

	constructor(id: string, order: string[]) {
		this.#id = id;
		this.ids = order;
		onMount(() => {
			const stepped = sessionStorage.getItem(STEP) === "1";
			sessionStorage.removeItem(STEP);
			this.list = listFrom(document.referrer, location.origin, sessionStorage.getItem(LIST));
			sessionStorage.setItem(LIST, this.list);
			const fromList =
				stepped || (!!document.referrer && new URL(document.referrer).pathname === WHOLE_LIST);
			this.#behind = fromList || !!history.state?.ivBehind;
			if (this.#behind) history.replaceState({ ...history.state, ivBehind: true }, "");
			if (filtered(this.list)) void this.#narrow(order);
		});
	}

	async #narrow(order: string[]) {
		try {
			const res = await fetch(GALLERY_DATA);
			if (res.ok) this.ids = walk(order, await res.json(), this.list, this.#id);
		} catch {
			// Offline: previous and next keep walking every demo.
		}
	}

	open(id: string) {
		const url = new URL(`/gallery/${id}/`, location.origin);
		url.search = location.search;
		url.searchParams.delete("tab");
		if (!this.#behind) return location.assign(url);
		sessionStorage.setItem(STEP, "1");
		location.replace(url);
	}

	step = (e: MouseEvent, id: string) => {
		if (!plain(e)) return;
		e.preventDefault();
		this.open(id);
	};

	/** The browser's own Back puts the list at the exact card; a changed set of picks needs the address instead. */
	back = (e: MouseEvent) => {
		if (!plain(e)) return;
		e.preventDefault();
		const list = new URL(this.list, location.origin);
		const pick = new URLSearchParams(location.search).get("pick") ?? "";
		if (this.#behind && pick === (list.searchParams.get("pick") ?? "")) return history.back();
		if (pick) list.searchParams.set("pick", pick);
		else list.searchParams.delete("pick");
		list.hash = this.#id;
		location.assign(list);
	};
}
