import type { Table, TableState } from "./data";

export interface Party {
	/** Arrival id; a walk-in has none. */
	id?: string;
	name: string;
	guests: number;
	table?: number | undefined;
}

export const stateLabel: Record<TableState, string> = {
	free: "Free",
	seated: "Seated",
	bill: "Bill asked",
	reserved: "Reserved",
};

/** Free tables that hold the party, smallest first; a booked party's own table leads. */
export function fits(all: Table[], party: Party): Table[] {
	const free = all.filter(
		(t) =>
			(t.state === "free" && t.seats >= party.guests) ||
			(t.id === party.table && t.state === "reserved")
	);
	return free.sort(
		(a, b) =>
			Number(b.id === party.table) - Number(a.id === party.table) ||
			a.seats - b.seats ||
			a.id - b.id
	);
}

/** What changes on a table when people sit or leave. Every key is present, so assigning it back undoes the change. */
export type Occupancy = Pick<Table, "state" | "party" | "guests" | "since" | "at">;

export const occupancy = ({ state, party, guests, since, at }: Table): Occupancy => ({
	state,
	party,
	guests,
	since,
	at,
});

export const EMPTY: Occupancy = {
	state: "free",
	party: undefined,
	guests: undefined,
	since: undefined,
	at: undefined,
};
