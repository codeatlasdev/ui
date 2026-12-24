import type { CoffeeId } from "./coffees";

export type EventKind = "roast" | "shipping" | "money" | "cafe";

export interface RoasteryEvent {
	day: string;
	at: string;
	kind: EventKind;
	title: string;
	detail: string;
	/** The coffee that was roasted or shipped. */
	coffee?: CoffeeId;
	/** The cafe the event is about. */
	cafe?: string;
}

export const events: RoasteryEvent[] = [
	{
		day: "2026-12-23",
		at: "09:05",
		kind: "cafe",
		title: "Fern Street has not ordered",
		detail: "Their usual 10 kg of Cinder House was due on Dec 16.",
		cafe: "fern",
	},
	{
		day: "2026-12-23",
		at: "08:45",
		kind: "money",
		title: "Juniper & Co paid $468",
		detail: "Invoice 2031, on its due day.",
		cafe: "juniper",
	},
	{
		day: "2026-12-23",
		at: "08:10",
		kind: "shipping",
		title: "Priya started packing order 1048",
		detail: "18 kg for Juniper & Co. The courier comes at 14:00.",
		cafe: "juniper",
	},
	{
		day: "2026-12-23",
		at: "07:30",
		kind: "roast",
		title: "Carlos roasted 12 kg of Cinder House",
		detail: "Drop at 11 min 40 s, 214 °C. Shelf is now 42 kg.",
		coffee: "espresso",
	},
	{
		day: "2026-12-22",
		at: "16:05",
		kind: "money",
		title: "Kiln Studio paid $232",
		detail: "Their first invoice, five days late.",
		cafe: "kiln",
	},
	{
		day: "2026-12-22",
		at: "11:20",
		kind: "money",
		title: "Jonah reminded Tidal Yard",
		detail: "Invoice 2039 for $366 was due on Dec 18.",
		cafe: "tidal",
	},
	{
		day: "2026-12-22",
		at: "09:00",
		kind: "roast",
		title: "Ana roasted 12 kg of Serra Alta",
		detail: "Covers Juniper today and Lantern on Thursday.",
		coffee: "serra",
	},
	{
		day: "2026-12-21",
		at: "15:40",
		kind: "shipping",
		title: "Priya shipped 26 kg to two cafes",
		detail: "Millrace Deli and Northbound.",
		cafe: "millrace",
	},
	{
		day: "2026-12-21",
		at: "11:12",
		kind: "cafe",
		title: "Northbound ordered 14 kg",
		detail: "8 kg Yirga Dawn and 6 kg Kirinyaga AA.",
		cafe: "northbound",
	},
	{
		day: "2026-12-21",
		at: "10:30",
		kind: "cafe",
		title: "Tidal Yard ordered 14 kg",
		detail: "8 kg Antigua Volcán and 6 kg Gayo Highland.",
		cafe: "tidal",
	},
	{
		day: "2026-12-18",
		at: "14:02",
		kind: "cafe",
		title: "Kiln Studio ordered a second time",
		detail: "4 kg Yirga Dawn and 4 kg Antigua Volcán.",
		cafe: "kiln",
	},
	{
		day: "2026-12-18",
		at: "09:20",
		kind: "cafe",
		title: "Press House ordered 12 kg",
		detail: "Huila Supremo, their sixth week in a row.",
		cafe: "press",
	},
];
