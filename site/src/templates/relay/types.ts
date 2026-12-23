export type Agent = "noor" | "theo" | "ines";
export type Queue = "us" | "them" | "closed";
export type ProductKind = "pannier" | "rolltop" | "handlebar" | "toptube" | "tote" | "buckle";

export interface Message {
	id: string;
	kind: "in" | "out" | "note" | "event";
	by: string;
	time: string;
	text: string;
}

export interface Conversation {
	id: string;
	customer: string;
	subject: string;
	queue: Queue;
	/** Minutes the customer has waited for an answer; only meaningful in the `us` queue. */
	waited: number;
	/** Time of the last message. */
	time: string;
	assignee: Agent | null;
	messages: Message[];
}

export interface Line {
	name: string;
	kind: ProductKind;
	qty: number;
	price: number;
}

export interface Order {
	id: string;
	date: string;
	/** Parcel position: 0 paid, 1 packed, 2 shipped, 3 delivered. */
	step: 0 | 1 | 2 | 3;
	stepNote: string;
	shipping: number;
	lines: Line[];
}

export interface Customer {
	name: string;
	email: string;
	city: string;
	since: string;
	/** Newest first; the first is the one the conversation is about. */
	orders: Order[];
}
