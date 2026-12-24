// The draft of a step form in `localStorage`: one per form and person, dropped when old.

import { STEP_DRAFT_PREFIX as PREFIX } from "../state/seed-keys.js";
import { storageGet, storageRemove, storageSet } from "../utils/local-storage.js";
import type { StepDef, StepPersist } from "./step-form.svelte.js";

const DAY = 86_400_000;
const draftKey = (p: StepPersist) =>
	`${PREFIX}:${encodeURIComponent(p.scope ?? "")}:${encodeURIComponent(p.key)}`;

interface Draft {
	v: 1;
	savedAt: number;
	/** Id of the step the person was on, or `null` for the review. */
	step: string | null;
	values: Record<string, unknown>;
}

/** A saved answer is reused only when it has the shape its step expects: a draft of an older version never breaks the form. */
function fits(step: StepDef, value: unknown): boolean {
	switch (step.kind) {
		case "list":
			return Array.isArray(value);
		case "search":
			return value === null || (typeof value === "object" && !Array.isArray(value));
		case "custom":
			return true;
		default:
			return typeof value === "string";
	}
}

/** The saved answers that still fit `steps`, and where the person was; `null` without a usable draft. */
export function readDraft(
	p: StepPersist,
	steps: readonly StepDef[]
): { step: string | null; values: [string, unknown][] } | null {
	const key = draftKey(p);
	const draft = storageGet<Draft | null>(key, null);
	if (!draft || draft.v !== 1) return null;
	if (p.ttlDays !== undefined && Date.now() - draft.savedAt >= p.ttlDays * DAY) {
		storageRemove(key);
		return null;
	}
	const values: [string, unknown][] = [];
	for (const s of steps) {
		const saved = draft.values?.[s.id];
		if (saved !== undefined && fits(s, saved)) values.push([s.id, saved]);
	}
	return { step: draft.step, values };
}

export function writeDraft(
	p: StepPersist,
	step: string | null,
	values: Record<string, unknown>
): void {
	storageSet<Draft>(draftKey(p), { v: 1, savedAt: Date.now(), step, values });
}

export function removeDraft(p: StepPersist): void {
	storageRemove(draftKey(p));
}

/**
 * Removes drafts from `localStorage`: those of `scope` (call it on sign-out with the user id), or every draft
 * when called without one. Other scopes keep theirs.
 */
export function clearDrafts(options: { scope?: string } = {}): void {
	const prefix =
		options.scope === undefined ? `${PREFIX}:` : `${PREFIX}:${encodeURIComponent(options.scope)}:`;
	try {
		const doomed: string[] = [];
		for (let i = 0; i < localStorage.length; i++) {
			const k = localStorage.key(i);
			if (k?.startsWith(prefix)) doomed.push(k);
		}
		for (const k of doomed) storageRemove(k);
	} catch {
		// Storage blocked: there is no draft to clear.
	}
}
