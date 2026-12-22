// `FeedList selectable`: the listbox model over the rows shown (`createListbox`, `aria-activedescendant`). The active
// row is kept by key, so arrivals let in above it leave it on the same item.
import { untrack } from "svelte";
import { createListbox } from "../../primitives/listbox.svelte.js";

type Key = string | number;

export function feedSelect<T>(opts: {
	uid: string;
	rows: () => readonly T[];
	getKey: (row: T) => Key;
	selected: () => Key | null;
	choose: (key: Key) => void;
}) {
	const optionId = (i: number) => `${opts.uid}-opt-${i}`;
	let cursor = $state<Key | undefined>();
	/** The list has focus: only then is the active row drawn (it is the focus indicator of an option). */
	let focused = $state(false);
	const listbox = createListbox({
		mode: "activedescendant",
		loop: false,
		items: () =>
			opts.rows().map((_, i) => ({
				id: optionId(i),
				el: () => document.getElementById(optionId(i)),
				// The name of the row when it says which part that is: an avatar's initials come before it.
				get text() {
					const el = document.getElementById(optionId(i));
					return (el?.querySelector("[data-ca-typeahead]") ?? el)?.textContent?.trim() ?? "";
				},
			})),
		onHighlight: (_, i) => (cursor = i < 0 ? undefined : opts.getKey(opts.rows()[i])),
		onSelect: (_, i) => opts.choose(opts.getKey(opts.rows()[i])),
	});

	$effect(() => {
		const rows = opts.rows();
		const at = cursor === undefined ? -1 : rows.findIndex((row) => opts.getKey(row) === cursor);
		untrack(() => {
			if (listbox.highlightedIndex !== at) listbox.highlightedIndex = at;
		});
	});

	const api = {
		listbox,
		optionId,
		/** Row `i` is drawn as the active row. */
		isActive: (i: number) => focused && listbox.isHighlighted(i),
		/** On focus with no active row: the selected row, else the first (APG). */
		onfocus() {
			focused = true;
			const rows = opts.rows();
			if (listbox.highlightedIndex >= 0 || !rows.length) return;
			const at = rows.findIndex((row) => opts.getKey(row) === opts.selected());
			listbox.highlight(Math.max(at, 0));
		},
		onblur() {
			focused = false;
		},
		/** A click on row `i`: it becomes the active row and is chosen. */
		pick(i: number) {
			listbox.highlight(i);
			opts.choose(opts.getKey(opts.rows()[i]));
		},
		/** The listbox element's own attributes and handlers, read in the template (reactive). */
		box: () => ({
			tabindex: 0,
			"aria-activedescendant": listbox.activeDescendant,
			onkeydown: listbox.onkeydown,
			onfocus: api.onfocus,
			onblur: api.onblur,
		}),
	};
	return api;
}
