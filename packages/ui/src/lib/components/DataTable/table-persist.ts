// What a DataTable with a `persistKey` remembers between visits: its density and which columns are hidden.

import { storageGet, storageSet } from "../../utils/local-storage.js";

export type DataTableDensity = "default" | "compact";

export interface PersistedTable {
	density?: DataTableDensity;
	/** `{ [columnId]: false }` for each hidden column, the shape of TanStack's `columnVisibility`. */
	columns?: Record<string, boolean>;
}

const storageKey = (persistKey: string) => `ca.datatable.${persistKey}`;

/** What was stored under `persistKey`; anything unreadable or of the wrong shape is dropped. */
export function readPersisted(persistKey: string): PersistedTable {
	const raw = storageGet<unknown>(storageKey(persistKey), null);
	if (!raw || typeof raw !== "object") return {};
	const { density, columns } = raw as Record<string, unknown>;
	const out: PersistedTable = {};
	if (density === "default" || density === "compact") out.density = density;
	if (columns && typeof columns === "object") {
		out.columns = Object.fromEntries(
			Object.entries(columns).filter(([, visible]) => typeof visible === "boolean")
		) as Record<string, boolean>;
	}
	return out;
}

/** Merges `patch` into what is stored under `persistKey`. */
export function writePersisted(persistKey: string, patch: PersistedTable): void {
	storageSet(storageKey(persistKey), { ...readPersisted(persistKey), ...patch });
}
