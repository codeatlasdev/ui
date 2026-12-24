import { tick } from "svelte";
import { composer as composerMessages } from "../../i18n/groups/composer.js";
import { useMessages } from "../../i18n/state.svelte.js";
import { announce } from "../../utils/announce.js";
import {
	applyTrigger,
	type ComposerSuggestion,
	type ComposerTrigger,
	findTrigger,
} from "../Chat/composer.js";
import { caretRect } from "./caret.js";
import { SuggestionState } from "./suggestion-state.svelte.js";

/** A suggestion that was inserted: what it replaced and what was written. */
export interface Picked {
	item: ComposerSuggestion;
	trigger: ComposerTrigger;
	/** Where the inserted text starts. */
	start: number;
	/** The inserted text. */
	inserted: string;
	/** The whole text after it. */
	text: string;
}

export interface SuggestionHost {
	field: () => HTMLTextAreaElement | null | undefined;
	value: () => string;
	triggers: () => readonly ComposerTrigger[];
	/** Writes the new text to the field's value. */
	write: (text: string, picked: Picked) => void;
}

/**
 * The suggestions of a textarea, shared by `MessageComposer` and `MentionField`: which trigger the caret is in,
 * its items, the highlighted one, the keys, and a trigger the person dismissed (it stays closed until they type
 * another). `SuggestionList` draws it. Call at component init.
 */
export class FieldSuggestions extends SuggestionState {
	#host: SuggestionHost;
	#t = useMessages(composerMessages);

	constructor(id: string, host: SuggestionHost) {
		super(id);
		this.#host = host;
	}

	/** Re-reads the trigger at the caret; a late answer to an older query is dropped. */
	refresh = async () => {
		const el = this.#host.field();
		const triggers = this.#host.triggers();
		if (!el) return;
		const caret = el.selectionStart ?? 0;
		const chars = triggers.map((x) => x.char);
		const hit = el.selectionEnd === caret ? findTrigger(this.#host.value(), caret, chars) : null;
		const trig = hit ? triggers.find((x) => x.char === hit.char) : undefined;
		if (!hit || !trig || hit.query.length < (trig.minQuery ?? 0) || hit.start === this.dismissed) {
			if (!hit || hit.start !== this.dismissed) this.dismissed = -1;
			if (this.found) this.close();
			return;
		}
		const mine = ++this.ask;
		const got = await trig.items(hit.query);
		if (mine !== this.ask) return; // a newer keystroke asked again
		[this.found, this.active, this.options, this.hi] = [hit, trig, got, 0];
		if (got.length === 0) {
			if (hit.query.length > 0) announce(this.#t().composer.noSuggestions);
			return;
		}
		if (this.marker) {
			const r = caretRect(el, hit.start);
			const at = this.marker.style;
			at.setProperty("--ca-caret-x", `${r.left + el.offsetLeft}px`);
			at.setProperty("--ca-caret-y", `${r.top + el.offsetTop}px`);
			at.setProperty("--ca-caret-h", `${r.height}px`);
		}
		announce(this.#t().composer.suggestionsFound(got.length));
	};

	/** Replaces the typed trigger and query with `item`, and puts the caret after it. */
	choose = async (item: ComposerSuggestion) => {
		const el = this.#host.field();
		const [found, trigger, value] = [this.found, this.active, this.#host.value()];
		if (!el || !found || !trigger) return;
		const inserted = trigger.insert ? trigger.insert(item) : `${trigger.char}${item.label} `;
		const next = applyTrigger(value, el.selectionStart ?? value.length, found.start, inserted);
		this.close();
		this.#host.write(next.text, { item, trigger, start: found.start, inserted, text: next.text });
		await tick();
		el.focus();
		el.setSelectionRange(next.caret, next.caret);
		trigger.onselect?.(item);
	};

	/** Arrows, Enter, Tab and Escape while the list is open; `true` when the list took the key. */
	keydown = (e: KeyboardEvent): boolean => {
		if (!this.open || e.isComposing || e.keyCode === 229) return false;
		const n = this.options.length;
		if (e.key === "ArrowDown" || e.key === "ArrowUp") {
			this.hi = (this.hi + (e.key === "ArrowDown" ? 1 : -1) + n) % n;
			document.getElementById(this.optionId(this.hi))?.scrollIntoView({ block: "nearest" });
		} else if ((e.key === "Enter" || e.key === "Tab") && !e.shiftKey) {
			void this.choose(this.options[this.hi]);
		} else if (e.key === "Escape") {
			e.stopPropagation();
			this.close(true);
		} else return false;
		e.preventDefault();
		return true;
	};

	/** The caret moved without typing: the word it is in may be a trigger now, or no longer. */
	keyup = (e: KeyboardEvent) => {
		if (
			["ArrowLeft", "ArrowRight", "Home", "End"].includes(e.key) ||
			(!this.open && (e.key === "ArrowUp" || e.key === "ArrowDown"))
		)
			void this.refresh();
	};
}
