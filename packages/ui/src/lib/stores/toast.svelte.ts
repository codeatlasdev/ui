// ─── Toast store ──────────────────────────────────────────────────────────────
import { type Component, type Snippet, untrack } from "svelte";
import { uid } from "../utils/index.js";
import type { SoundProp } from "../utils/sound-bus.js";
export type ToastVariant = "default" | "success" | "error" | "warning" | "info";

/** Where a stack sits on the screen. */
export type ToastPosition =
	| "top-left"
	| "top-center"
	| "top-right"
	| "bottom-left"
	| "bottom-center"
	| "bottom-right";

/** A lucide-style icon component. */
export type ToastIcon = Component<{ size?: number; class?: string; "aria-hidden"?: "true" }>;

export interface ToastItem {
	id: string;
	message: string;
	variant: ToastVariant;
	duration: number; // ms; 0 = persistent
	/** How many identical calls this toast stands for (`×3`). Absent or 1 for a fresh toast. */
	count?: number;
	/** Secondary line under the message. */
	description?: string;
	/** One inline action; clicking it runs `onClick` and dismisses the toast. */
	action?: ToastAction;
	/** Plays `success`, `error` or `warning` by variant (`notify` otherwise; a cue name replaces it) when `@codeatlasdev/ui/sound` is on. */
	sound?: SoundProp;
	/** Several inline buttons; each runs its `onClick` and dismisses the toast. */
	actions?: ToastAction[];
	/** Replaces the variant icon. */
	icon?: ToastIcon;
	/** Decorative leading content (an `Avatar`); replaces the icon. */
	avatar?: Snippet;
	/** Stack the toast belongs to; the Toaster's `position` when absent. */
	position?: ToastPosition;
	/** Makes the message a button: runs it and dismisses the toast. */
	onclick?: () => void;
	/** `false` removes the close button and the Escape key: the toast goes when you remove it. */
	dismissible?: boolean;
	/** Never auto-dismisses and is the last to be dropped when the stack is full. */
	sticky?: boolean;
	/** A `toast.promise` is pending: shows a spinner. */
	loading?: boolean;
}

export interface ToastAction {
	label: string;
	onClick: () => void;
}

export interface ToastOptions {
	variant?: ToastVariant;
	/** Auto-dismiss delay in ms. 0 keeps the toast until dismissed. @default 4000 */
	duration?: number;
	/** Replaces the toast with this id in place (new text, variant and timer) instead of stacking a new one. */
	id?: string;
	/** Secondary, smaller line under the message. */
	description?: string;
	/** One inline button (label + handler). Clicking it runs `onClick` and dismisses the toast. An actionable toast lasts 8000 ms unless `duration` says otherwise. */
	action?: ToastAction;
	/** Plays the cue of the variant (`success`, `error`, `warning`, else `notify`) when the toast appears; a cue name replaces it. Needs `@codeatlasdev/ui/sound`. */
	sound?: SoundProp;
	/** Several inline buttons (label + handler), like `action`; each runs `onClick` and dismisses the toast. */
	actions?: ToastAction[];
	/** Icon component in place of the variant icon (`Bell`, `Phone`). */
	icon?: ToastIcon;
	/** Leading avatar, rendered decorative (say who in the message). Replaces `icon`. */
	avatar?: Snippet;
	/** Which stack the toast joins; the `<Toaster position>` when omitted. */
	position?: ToastPosition;
	/** Makes the message a button: runs it and dismisses the toast ("open the conversation"). */
	onclick?: () => void;
	/** `false` hides the close button and ignores Escape, for a state the app ends itself. @default true */
	dismissible?: boolean;
	/** No auto-dismiss, no hover timer, and the last to go when the stack is full (a call, a lost connection). */
	sticky?: boolean;
}

/** What `toast.promise` shows: `success` and `error` are text or a function of the result. */
export interface ToastPromiseOptions<T>
	extends Omit<ToastOptions, "variant" | "duration" | "sticky"> {
	loading: string;
	success: string | ((value: T) => string);
	error: string | ((reason: unknown) => string);
	/** How long the result stays, in ms. @default 4000 */
	duration?: number;
}

/** Most toasts on screen at once by default; the oldest is dropped past this. */
export const TOAST_MAX = 3;
const DEFAULT_DURATION = 4000;
const ACTION_DURATION = 8000;

function createToastStore() {
	let items = $state<ToastItem[]>([]);
	let max = TOAST_MAX;
	// Auto-dismiss timers by toast id. Replacing/removing a toast always clears its timer, so a
	// dropped toast can never remove a later one that reused its id.
	const timers = new Map<string, number>();
	// Pointer/focus pause (WCAG 2.2.1): the time left per paused toast, and the deadline of running ones.
	const paused = new Map<string, number>();
	const deadlines = new Map<string, number>();
	// Page in the background (#662): no toast runs out unread; the time left per toast while hidden.
	let pageHidden = false;
	const held = new Map<string, number>();

	function disarm(id: string) {
		clearTimeout(timers.get(id));
		timers.delete(id);
		deadlines.delete(id);
	}

	function arm(id: string, duration: number) {
		disarm(id);
		if (paused.has(id)) {
			paused.set(id, duration);
			return;
		}
		if (pageHidden) {
			held.set(id, duration);
			return;
		}
		if (duration > 0) {
			deadlines.set(id, Date.now() + duration);
			timers.set(id, Number(setTimeout(() => remove(id), duration)));
		}
	}

	function remove(id: string) {
		disarm(id);
		paused.delete(id);
		held.delete(id);
		items = items.filter((t) => t.id !== id);
	}

	/** Stops the auto-dismiss timer (hover/focus). A no-op for persistent toasts. */
	function pause(id: string) {
		const deadline = deadlines.get(id);
		if (
			paused.has(id) ||
			(deadline === undefined && !items.some((t) => t.id === id && t.duration > 0))
		)
			return;
		paused.set(id, deadline === undefined ? 0 : Math.max(deadline - Date.now(), 0));
		disarm(id);
	}

	/** The page went to the background or came back (#662): hold every running timer, then restart it. */
	function setPageHidden(hidden: boolean) {
		if (hidden === pageHidden) return;
		pageHidden = hidden;
		if (hidden) {
			for (const [id, deadline] of deadlines) {
				held.set(id, Math.max(deadline - Date.now(), 0));
				disarm(id);
			}
			return;
		}
		const back = [...held];
		held.clear();
		for (const [id, left] of back) arm(id, left);
	}

	/** Restarts the timer with the time that was left when it was paused. */
	function resume(id: string) {
		const left = paused.get(id);
		if (left === undefined) return;
		paused.delete(id);
		arm(id, left);
	}

	/** Drops from the front, plain toasts before sticky ones, until `max` remain. */
	function trim(list: ToastItem[]): ToastItem[] {
		const next = [...list];
		while (next.length > max) {
			// The newest toast is never the one dropped: plain ones go first, then the oldest sticky one.
			const at = Math.max(
				0,
				next.slice(0, -1).findIndex((t) => !t.sticky)
			);
			const [dropped] = next.splice(at, 1);
			if (dropped) {
				disarm(dropped.id);
				paused.delete(dropped.id);
				held.delete(dropped.id);
			}
		}
		return next;
	}

	function add(
		message: string,
		variant: ToastVariant,
		opts: ToastOptions & { loading?: boolean } = {}
	): string {
		const {
			description,
			action,
			actions,
			icon,
			avatar,
			position,
			onclick,
			dismissible,
			sticky,
			sound,
		} = opts;
		const hasAction = !!action || !!actions?.length;
		const duration = sticky
			? 0
			: (opts.duration ?? (hasAction ? ACTION_DURATION : DEFAULT_DURATION));
		const byId = opts.id !== undefined;
		// A toast with a handler, an avatar or a pending promise is never a repeat: each carries its own.
		const unique = hasAction || !!onclick || !!avatar || !!opts.loading;
		const existing = byId
			? items.find((t) => t.id === opts.id)
			: unique
				? undefined
				: items.find(
						(t) =>
							t.variant === variant &&
							t.message === message &&
							t.description === description &&
							!t.action &&
							!t.actions &&
							!t.onclick &&
							!t.avatar &&
							!t.loading
					);
		const make = (id: string, count: number): ToastItem => ({
			id,
			message,
			variant,
			duration,
			count,
			description,
			action,
			sound,
			// Absent options stay absent, so an item keeps the shape it had before they existed.
			...(actions && { actions }),
			...(icon && { icon }),
			...(avatar && { avatar }),
			...(position && { position }),
			...(onclick && { onclick }),
			...(dismissible === false && { dismissible }),
			...(sticky && { sticky }),
			...(opts.loading && { loading: true }),
		});

		if (existing) {
			const count = byId ? 1 : (existing.count ?? 1) + 1;
			items = items.map((t) => (t === existing ? make(t.id, count) : t));
			arm(existing.id, duration);
			return existing.id;
		}

		const id = opts.id ?? uid("toast");
		items = trim([...items, make(id, 1)]);
		arm(id, duration);
		return id;
	}

	function setMax(n: number) {
		max = Math.max(1, Math.floor(n));
		items = trim(items);
	}

	function promise<T>(p: Promise<T>, o: ToastPromiseOptions<T>): Promise<T> {
		const { loading, success, error, duration, ...rest } = o;
		const id = o.id ?? uid("toast");
		add(loading, "default", { ...rest, id, duration: 0, loading: true });
		// Two branches on the same promise: the caller keeps its own `await`, and a rejection reaches it too.
		p.then(
			(value) =>
				add(typeof success === "function" ? success(value) : success, "success", {
					...rest,
					id,
					duration,
				}),
			(reason) =>
				add(typeof error === "function" ? error(reason) : error, "error", { ...rest, id, duration })
		);
		return p;
	}

	// Commands, not reads (#1478): called inside an `$effect` (a toast on mount, removed by the cleanup),
	// reading the list they rewrite would make the effect depend on it and loop.
	const command =
		<A extends unknown[], R>(fn: (...args: A) => R) =>
		(...args: A): R =>
			untrack(() => fn(...args));
	const shortcut = (variant: ToastVariant) =>
		command((message: string, o?: number | ToastOptions) =>
			add(message, variant, typeof o === "number" ? { duration: o } : o)
		);

	return {
		get items() {
			return items;
		},
		remove: command(remove),
		pause: command(pause),
		resume: command(resume),
		/** Internal: the Toaster tells the queue when the page goes to the background (#662). */
		setPageHidden: command(setPageHidden),
		show: command((message: string, o?: ToastOptions) => add(message, o?.variant ?? "default", o)),
		/** Runs `promise` behind one toast: a loading spinner, then the success or error text in the same place. Returns `promise` itself. */
		promise: command(promise) as typeof promise,
		/** Most toasts shown at once (default 3). `<Toaster max>` sets it. */
		setMax: command(setMax),
		success: shortcut("success"),
		error: shortcut("error"),
		warning: shortcut("warning"),
		info: shortcut("info"),
	};
}

/** Toast queue: `toast.show(message, opts)` and the `success`/`error`/`warning`/`info` shortcuts push an item, `toast.remove(id)` drops it. An identical message and variant bumps `count` and restarts the timer instead of stacking, at most 3 show at once by default (`setMax`; the oldest plain one goes first), and `{ id }` replaces a specific toast in place. `description` adds a secondary line, `action: { label, onClick }` one inline button (8 s by default) and `actions` several; `icon`, `avatar`, `position`, `onclick` (the message becomes a button), `dismissible: false` and `sticky` shape the rest. `toast.promise(promise, { loading, success, error })` shows a spinner toast and replaces it in place with the result. `pause(id)`/`resume(id)` hold the auto-dismiss timer while a toast is hovered or focused. Render the queue with `<Toaster />` once in the root layout. */
export const toast = createToastStore();
