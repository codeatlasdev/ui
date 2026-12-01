/**
 * Which attributes an element accepts, for the components that forward the rest of their props to it
 * (`rest` in `components.json`, #1066): a name that is neither a prop of the component nor an attribute
 * of that element is a typo or an invention, not a pass-through.
 *
 * Source: the HTML Standard, "Attributes" index and each element's content attributes
 * (https://html.spec.whatwg.org/multipage/indices.html#attributes-3). `svg` and `svelte:element` take any
 * name (SVG has hundreds, and `svelte:element` is whatever tag the caller chose); a tag this table does
 * not know is read the same way, so the check never invents a finding for an element it cannot judge.
 */

const words = (s: string) => new Set(s.split(/\s+/).filter(Boolean));

/** The global attributes: valid on every HTML element. */
const GLOBAL =
	words(`accesskey autocapitalize autofocus class contenteditable dir draggable enterkeyhint
	exportparts hidden id inert inputmode is itemid itemprop itemref itemscope itemtype lang nonce part
	popover role slot spellcheck style tabindex title translate writingsuggestions`);

/** Content attributes of each element, beyond the global ones. An empty entry: the element has none. */
const BY_TAG: Record<string, Set<string>> = {
	a: words("href target rel download hreflang type ping referrerpolicy"),
	article: words(""),
	aside: words(""),
	button:
		words(`type disabled form formaction formenctype formmethod formnovalidate formtarget name value
		popovertarget popovertargetaction command commandfor`),
	canvas: words("width height"),
	del: words("cite datetime"),
	details: words("open name"),
	dialog: words("open closedby"),
	div: words(""),
	dl: words(""),
	fieldset: words("disabled form name"),
	header: words(""),
	img: words(`src srcset sizes alt width height loading decoding crossorigin referrerpolicy usemap ismap
		fetchpriority`),
	input: words(`accept alt autocomplete capture checked dirname disabled form formaction formenctype
		formmethod formnovalidate formtarget height list max maxlength min minlength multiple name pattern
		placeholder popovertarget popovertargetaction readonly required size src step type value width`),
	kbd: words(""),
	label: words("for form"),
	li: words("value"),
	main: words(""),
	mark: words(""),
	nav: words(""),
	ol: words("reversed start type"),
	p: words(""),
	section: words(""),
	span: words(""),
	table: words(""),
	textarea:
		words(`autocomplete cols dirname disabled form maxlength minlength name placeholder readonly
		required rows wrap`),
	th: words("abbr colspan headers rowspan scope"),
	tr: words(""),
	ul: words(""),
};

/** `aria-*`, `data-*` and a lowercase `on<event>` handler are valid on every element. */
const UNIVERSAL = /^(?:aria-[\w-]+|data-[\w.-]+|on[a-z]+)$/;

/** Whether `name` is an attribute of `tag`, or of every element (so a forward cannot be judged wrong). */
export function isAttributeOf(tag: string, name: string): boolean {
	if (UNIVERSAL.test(name) || GLOBAL.has(name)) return true;
	const own = BY_TAG[tag];
	return own === undefined || own.has(name);
}
