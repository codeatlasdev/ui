import {
	applyTrigger,
	type ComposerSuggestion,
	type ComposerTrigger,
	type FoundTrigger,
	findTrigger,
} from "./composer.js";

/**
 * The suggestion list of `MessageComposer`: which trigger the caret is in, its items, the highlighted one, and a
 * trigger the person dismissed (it stays closed until they type another). The component owns the DOM side.
 */
export class ComposerSuggestions {
	found = $state<FoundTrigger | null>(null);
	active = $state<ComposerTrigger | null>(null);
	options = $state.raw<readonly ComposerSuggestion[]>([]);
	hi = $state(0);
	open = $derived(this.found !== null && this.options.length > 0);
	#dismissed = -1;
	#ask = 0;
	// A press on an option is in flight (#1882): on a tap WebKit blurs the field before the synthetic mouse events,
	// so closing on that blur removed the option before its click. The click, a new focus or a close ends it.
	#pressing = false;
	#field: () => HTMLTextAreaElement | null | undefined;
	#value: () => string;

	constructor(field: () => HTMLTextAreaElement | null | undefined, value: () => string) {
		this.#field = field;
		this.#value = value;
	}

	close(remember = false) {
		this.#pressing = false;
		if (remember && this.found) this.#dismissed = this.found.start;
		this.#ask++;
		this.found = null;
		this.active = null;
		this.options = [];
		this.hi = 0;
	}

	press = () => (this.#pressing = true);
	focused = () => (this.#pressing = false);
	blurred = () => this.#pressing || this.close();

	/** Re-reads the trigger at the caret; resolves to it when this request (still the latest) set the list. */
	async refresh(triggers: readonly ComposerTrigger[]): Promise<FoundTrigger | null> {
		const el = this.#field();
		if (!el || triggers.length === 0) return null;
		const caret = el.selectionStart ?? 0;
		const chars = triggers.map((x) => x.char);
		const hit = el.selectionEnd === caret ? findTrigger(this.#value(), caret, chars) : null;
		const trig = hit ? triggers.find((x) => x.char === hit.char) : undefined;
		if (!hit || !trig || hit.query.length < (trig.minQuery ?? 0) || hit.start === this.#dismissed) {
			if (!hit || hit.start !== this.#dismissed) this.#dismissed = -1;
			if (this.found) this.close();
			return null;
		}
		const mine = ++this.#ask;
		const got = await trig.items(hit.query);
		if (mine !== this.#ask) return null; // a newer keystroke asked again
		[this.found, this.active, this.options, this.hi] = [hit, trig, got, 0];
		return hit;
	}

	/** The text and caret once `item` replaces the trigger, and the trigger it came from; closes the list. */
	pick(item: ComposerSuggestion) {
		const el = this.#field();
		const [found, trig, value] = [this.found, this.active, this.#value()];
		if (!el || !found || !trig) return null;
		const text = trig.insert ? trig.insert(item) : `${trig.char}${item.label} `;
		const next = applyTrigger(value, el.selectionStart ?? value.length, found.start, text);
		this.close();
		return { ...next, trig };
	}
}
