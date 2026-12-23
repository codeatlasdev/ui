import { toast } from "@codeatlasdev/ui";
import { type Arrival, arrivals, NOW, type Table, tables } from "./data";
import { EMPTY, type Occupancy, occupancy, type Party } from "./seating";

/** The room tonight: its tables, who is still to come, and the party being seated. */
export class Floor {
	tables = $state(tables());
	arrivals = $state(arrivals());
	party = $state<Party | null>(null);
	#selected = $state<number | null>(null);
	selected = $derived(this.tables.find((t) => t.id === this.#selected));

	select(id: number | null) {
		this.#selected = id;
	}

	choose(party: Party | null) {
		this.party = party;
		this.#selected = null;
	}

	/** Changes a table and says so, with a way back. */
	#change(t: Table, to: Occupancy, message: string, arrival?: Arrival) {
		const was = occupancy(t);
		Object.assign(t, to);
		const undo = () => {
			Object.assign(t, was);
			if (arrival)
				this.arrivals = [...this.arrivals, arrival].sort((a, b) => a.time.localeCompare(b.time));
		};
		toast.show(message, { duration: 8000, action: { label: "Undo", onClick: undo } });
	}

	seat(t: Table) {
		const p = this.party;
		if (!p) return;
		const arrival = this.arrivals.find((a) => a.id === p.id);
		this.arrivals = this.arrivals.filter((a) => a.id !== p.id);
		this.party = null;
		const seated = {
			...EMPTY,
			state: "seated",
			party: p.name,
			guests: p.guests,
			since: NOW,
		} as const;
		this.#change(t, seated, `${p.name} seated at table ${t.id}`, arrival);
	}

	askBill(t: Table) {
		t.state = "bill";
	}

	clear(t: Table) {
		this.#selected = null;
		this.#change(t, EMPTY, `Table ${t.id} is free`);
	}
}
