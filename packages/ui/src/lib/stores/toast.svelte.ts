// ─── Toast store ──────────────────────────────────────────────────────────────
import { DEV } from "esm-env";
import { errorMessage } from "../utils/error-message.js";
import { uid } from "../utils/index.js";
import { command, ignoredOnServer } from "./command.js";
import type {
	ToastVariant,
	ToastItem,
	ToastHost,
	ToastOptions,
	ToastPromiseOptions,
} from "./toast-types.js";

export type {
	ToastVariant,
	ToastPosition,
	ToastIcon,
	ToastItem,
	ToastHost,
	ToastAction,
	ToastOptions,
	ToastPromiseOptions,
} from "./toast-types.js";

/** Most toasts on screen at once by default; the oldest is dropped past this. */
export const TOAST_MAX = 3;
const DEFAULT_DURATION = 4000;
const ACTION_DURATION = 8000;

function createToastStore() {
	let items = $state<ToastItem[]>([]);
	let max = TOAST_MAX;
	let hosts = $state.raw<ToastHost[]>([]);
	// Auto-dismiss timers by id, cleared on replace or remove: a dropped toast never removes a later one.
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

	/** The Toaster that shows `item` (#2509): the one it names, else the default (the viewport one without an id). */
	function hostOf(item: { toaster?: string }): ToastHost | undefined {
		return (
			(item.toaster !== undefined && hosts.find((h) => h.id === item.toaster)) ||
			hosts.find((h) => h.id === undefined && !h.inline) ||
			hosts.find((h) => h.id === undefined) ||
			hosts[0]
		);
	}

	/** Drops from the front, plain toasts before sticky ones, until each Toaster holds at most its `max`. */
	function trim(list: ToastItem[]): ToastItem[] {
		const next = [...list];
		for (const host of new Set(next.map(hostOf))) {
			const own = next.filter((t) => hostOf(t) === host);
			while (own.length > (host?.max ?? max)) {
				// The newest toast is never the one dropped: plain ones go first, then the oldest sticky one.
				const at = Math.max(
					0,
					own.slice(0, -1).findIndex((t) => !t.sticky)
				);
				const [dropped] = own.splice(at, 1);
				next.splice(next.indexOf(dropped), 1);
				disarm(dropped.id);
				paused.delete(dropped.id);
				held.delete(dropped.id);
			}
		}
		return next;
	}

	function register(host: ToastHost): () => void {
		hosts = [...hosts, host];
		items = trim(items);
		return () => {
			hosts = hosts.filter((h) => h !== host);
		};
	}

	function add(
		message: string,
		variant: ToastVariant,
		opts: ToastOptions & { loading?: boolean } = {}
	): string {
		if (ignoredOnServer("toast")) return opts.id ?? uid("toast");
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
			toaster,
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
							t.toaster === toaster &&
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
			// A replacement by id that names no Toaster stays where it was.
			...((toaster ?? existing?.toaster) !== undefined && {
				toaster: toaster ?? existing?.toaster,
			}),
		});

		const id = existing?.id ?? opts.id ?? uid("toast");
		if (existing) {
			const count = byId ? 1 : (existing.count ?? 1) + 1;
			items = items.map((t) => (t === existing ? make(id, count) : t));
		} else items = trim([...items, make(id, 1)]);
		arm(id, duration);
		if (DEV) void import("./toast-warn.svelte.js");
		return id;
	}

	function setMax(n: number) {
		max = Math.max(1, Math.floor(n));
		items = trim(items);
	}

	function promise<T>(p: Promise<T>, o: ToastPromiseOptions<T>): Promise<T> {
		const { loading, success, error = errorMessage, duration, ...rest } = o;
		const id = o.id ?? uid("toast");
		add(loading, "default", { ...rest, id, duration: 0, loading: true });
		const settled = { ...rest, id, duration };
		p.then(
			(value) => add(typeof success === "function" ? success(value) : success, "success", settled),
			(reason) => add(typeof error === "function" ? error(reason) : error, "error", settled)
		);
		return p;
	}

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
		/** Internal: a mounted Toaster announces itself; returns its removal. */
		register: command(register),
		/** Internal: the Toaster that shows an item. */
		hostOf,
		/** A spinner toast that stays until you replace it (`toast.success(text, { id })`) or remove it. Returns its id. */
		loading: command((message: string, o?: Omit<ToastOptions, "duration">) =>
			add(message, o?.variant ?? "default", { ...o, duration: 0, loading: true })
		),
		success: shortcut("success"),
		error: shortcut("error"),
		warning: shortcut("warning"),
		info: shortcut("info"),
	};
}

/** Toast queue: `toast.show(message, opts)` and the `success`/`error`/`warning`/`info` shortcuts push an item, `toast.remove(id)` drops it. An identical message and variant bumps `count` and restarts the timer instead of stacking, at most 3 show at once by default (`setMax`; the oldest plain one goes first), and `{ id }` replaces a specific toast in place. `description` adds a secondary line, `action: { label, onClick }` one inline button (8 s by default) and `actions` several; `icon`, `avatar`, `position`, `onclick` (the message becomes a button), `dismissible: false` and `sticky` shape the rest. `toast.promise(promise, { loading, success, error })` shows a spinner toast and replaces it in place with the result. `pause(id)`/`resume(id)` hold the auto-dismiss timer while a toast is hovered or focused. Render the queue with `<Toaster />` once in the root layout. */
export const toast = createToastStore();
