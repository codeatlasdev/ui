/** The same six payments in both halves of the comparison. */
export const PAYMENTS = [
	{ id: 1, who: "Ana Souza", kind: "pix", when: "14:32", total: 124000 },
	{ id: 2, who: "Bruno Lima", kind: "card", when: "13:10", total: 38990 },
	{ id: 3, who: "Carla Mendes", kind: "boleto", when: "11:48", total: 201550 },
	{ id: 4, who: "Diego Rocha", kind: "pix", when: "10:21", total: 8900 },
] as const;
export const KIND_NAME = { pix: "Pix", card: "Card", boleto: "Boleto" };
export const money = (cents: number) =>
	new Intl.NumberFormat("en-US", { style: "currency", currency: "BRL" }).format(cents / 100);
