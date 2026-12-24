import type { ComposerSuggestion, ComposerTrigger, FoundTrigger } from "../Chat/composer.js";

/** The list's state, and when it closes. `FieldSuggestions` adds what fills it. */
export class SuggestionState {
	found = $state<FoundTrigger | null>(null);
	active = $state<ComposerTrigger | null>(null);
	options = $state.raw<readonly ComposerSuggestion[]>([]);
	hi = $state(0);
	open = $derived(this.found !== null && this.options.length > 0);
	/** A zero-size element at the typed character, set by `SuggestionList`: the list is positioned against it. */
	marker = $state<HTMLElement | null>(null);
	readonly listId: string;
	/** Start of a trigger the person dismissed: it stays closed until they type another. */
	dismissed = -1;
	/** The number of the latest request; an older answer is dropped. */
	ask = 0;
	// A press on an option is in flight (#1882): on a tap WebKit blurs the field before the synthetic mouse events,
	// so closing on that blur removed the option before its click. The click, a new focus or a close ends it.
	#pressing = false;

	constructor(id: string) {
		this.listId = `${id}-list`;
	}

	optionId = (i: number) => `${this.listId}-${i}`;

	close = (remember = false) => {
		this.#pressing = false;
		if (remember && this.found) this.dismissed = this.found.start;
		this.ask++;
		this.found = null;
		this.active = null;
		this.options = [];
		this.hi = 0;
	};

	press = () => (this.#pressing = true);
	focused = () => (this.#pressing = false);
	blurred = () => this.#pressing || this.close();
}
