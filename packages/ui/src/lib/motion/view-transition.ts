/** What a navigation is, so the CSS can pick a direction: `push` forward, `pop` back, `tab` sideways. Any string works. */
export type TransitionType = "push" | "pop" | "tab" | (string & {});

export interface ViewTransitionOptions {
	/** The kinds of this transition. They reach the CSS as `:active-view-transition-type(push)` and as `<html data-ca-vt="push">` while it runs. */
	types?: TransitionType[];
	/** Run the update with no transition (a wide screen, a change that only moves the search or the hash). */
	skip?: boolean;
}

/**
 * The `style` declaration that names an element for a view transition, checked: the same name on the
 * old and the new page is what morphs it (a cover in a list into the cover of its detail). A name
 * CSS would drop (a space, a digit first, `none`) throws instead of silently doing nothing. Never name
 * a bar that stays on every page: the browser then cross-fades two frozen pictures of it.
 *
 *   <img style={vtName(`plan-${id}`)} />
 */
export function vtName(name: string): string {
	if (!/^(?!(none|auto|match-element)$)[A-Za-z_][\w-]*$/.test(name))
		throw new Error(`[codeatlasdev/ui] view-transition-name: "${name}" is not a valid name`);
	return `view-transition-name: ${name}`;
}

type Update = () => Promise<void>;
type Starter = (arg: Update | { update: Update; types?: string[] }) => { finished: Promise<void> };

/** The transition that owns `data-ca-vt`: one that ends under a newer one leaves it alone (#2653). */
let latest = 0;

/**
 * Runs `update` (the change that swaps the page) inside `document.startViewTransition`, and resolves
 * when the transition has finished. It only runs `update`, with no transition, under
 * `prefers-reduced-motion: reduce`, with `skip`, and where the browser has no View Transitions API. A
 * rejection of `update` rejects the promise either way.
 *
 * In SvelteKit's `onNavigate` use `navigationTransition` (`@codeatlasdev/ui/kit`): the router waits for what the hook returns before it swaps the
 * page, and this promise settles after the swap, so returning it freezes the navigation.
 */
export async function viewTransition(
	update: () => void | Promise<void>,
	{ types = [], skip = false }: ViewTransitionOptions = {}
): Promise<void> {
	const start = (
		typeof document !== "undefined"
			? (document as unknown as { startViewTransition?: Starter }).startViewTransition
			: undefined
	)?.bind(document);
	const reduced =
		typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;
	if (!start || skip || reduced) return void (await update());
	const root = document.documentElement;
	const run = async () => void (await update());
	const begin = () => {
		try {
			return start({ update: run, types });
		} catch {
			return start(run); // Safari 18.0 and 18.1, Chrome 111 to 124: a function only (#2654)
		}
	};
	const mine = ++latest;
	const mark = (kinds: string[]) =>
		kinds.length
			? root.setAttribute("data-ca-vt", kinds.join(" "))
			: root.removeAttribute("data-ca-vt");
	mark(types);
	try {
		await begin().finished;
	} finally {
		if (mine === latest) mark([]);
	}
}
