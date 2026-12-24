import type { Component, Snippet } from "svelte";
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
	/** A `toast.promise` or `toast.loading` is pending: shows a spinner. */
	loading?: boolean;
	/** `id` of the `<Toaster>` that shows it; absent, the default one. */
	toaster?: string;
}

/** A mounted `<Toaster>`, as the queue sees it. */
export interface ToastHost {
	id?: string;
	inline?: boolean;
	max?: number;
}

export interface ToastAction {
	label: string;
	onClick: () => void;
}

export interface ToastOptions {
	variant?: ToastVariant;
	/** Auto-dismiss delay in ms. 0 keeps the toast until dismissed. @default 4000 */
	duration?: number;
	/** The `<Toaster id>` that shows this toast. Absent, or naming one that is not mounted: the default Toaster. */
	toaster?: string;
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

/** What `toast.promise` shows: text or a function of the result. Without `error`, `errorMessage(reason)`; both branches leave `p` to its caller. */
export interface ToastPromiseOptions<T> extends Omit<
	ToastOptions,
	"variant" | "duration" | "sticky"
> {
	loading: string;
	success: string | ((value: T) => string);
	error?: string | ((reason: unknown) => string);
	/** How long the result stays, in ms. @default 4000 */
	duration?: number;
}
