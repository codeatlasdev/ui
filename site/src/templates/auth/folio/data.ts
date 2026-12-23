export interface Trade {
	label: string;
	headline: string;
	works: [string, string, string];
	services: { name: string; price: string }[];
}

export type TradeId = "illustrator" | "photographer" | "writer" | "developer";

export const TRADES: Record<TradeId, Trade> = {
	illustrator: {
		label: "Illustrator",
		headline: "Drawings for books, packaging and posters.",
		works: ["Seed catalogue cover", "Bakery bags", "Jazz week poster"],
		services: [
			{ name: "Spot illustration", price: "$240" },
			{ name: "Book cover", price: "$1,400" },
			{ name: "Packaging set", price: "$2,100" },
		],
	},
	photographer: {
		label: "Photographer",
		headline: "Portraits and food, in daylight.",
		works: ["Ceramics studio", "Market mornings", "Chef portraits"],
		services: [
			{ name: "Portrait session", price: "$320" },
			{ name: "Half day", price: "$780" },
			{ name: "Full day", price: "$1,350" },
		],
	},
	writer: {
		label: "Writer",
		headline: "Plain words for products and shops.",
		works: ["Onboarding rewrite", "Spring lookbook", "Annual letter"],
		services: [
			{ name: "Landing page", price: "$900" },
			{ name: "Product naming", price: "$600" },
			{ name: "Day rate", price: "$520" },
		],
	},
	developer: {
		label: "Developer",
		headline: "Small, fast sites for small businesses.",
		works: ["Florist shop", "Clinic booking", "Museum guide"],
		services: [
			{ name: "Landing page", price: "$1,200" },
			{ name: "Online shop", price: "$2,800" },
			{ name: "Day rate", price: "$640" },
		],
	},
};

export const TRADE_ITEMS = [
	{ value: "illustrator", label: "Drawing" },
	{ value: "photographer", label: "Photos" },
	{ value: "writer", label: "Writing" },
	{ value: "developer", label: "Code" },
];

export const ACCENTS = [
	{ value: "2", label: "Clay", color: "var(--ca-cat-2)" },
	{ value: "1", label: "Cobalt", color: "var(--ca-cat-1)" },
	{ value: "3", label: "Fern", color: "var(--ca-cat-3)" },
	{ value: "5", label: "Plum", color: "var(--ca-cat-5)" },
	{ value: "4", label: "Lagoon", color: "var(--ca-cat-4)" },
];

const TAKEN = ["admin", "studio", "sam", "folio"];

export const slug = (text: string) =>
	text
		.normalize("NFD")
		.replace(/[\u0300-\u036f]/g, "")
		.toLowerCase()
		.replace(/[^a-z0-9]+/g, "-")
		.replace(/^-+/, "")
		.slice(0, 24);

export function addressError(address: string): string | undefined {
	if (TAKEN.includes(address)) return `folio.site/${address} is taken. Try ${address}-works.`;
	if (address && address.length < 3) return "Use at least 3 characters.";
	return undefined;
}

export interface Draft {
	name: string;
	address: string;
	trade: TradeId;
	accent: string;
}
