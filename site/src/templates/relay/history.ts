/** What happened before each conversation, oldest first: orders and earlier contact. */
export const history: Record<string, [when: string, what: string][]> = {
	c1: [
		["2 Mar 2025", "First order, NB-3511: top tube bag and field tote"],
		["3 Mar 2025", "Asked about a gift receipt. Ines answered the same day"],
		["8 Dec", "Ordered two Harbour panniers, NB-4182, $258"],
		["12 Dec", "NB-4182 delivered"],
	],
	c2: [
		["22 Dec", "First order, NB-4231: commuter roll top and top tube bag, $186"],
		["Today 09:30", "Packed, the courier collects at 17:00"],
	],
	c3: [
		["14 Sep", "Ordered a commuter roll top, NB-3907, $156"],
		["19 Sep", "NB-3907 delivered"],
	],
	c4: [
		["16 Dec", "Ordered a handlebar roll and two buckle sets, NB-4206, $90"],
		["18 Dec", "NB-4206 handed to the courier"],
		["Today 11:02", "Courier marked NB-4206 delivered"],
	],
	c5: [
		["11 Jun", "First order, NB-3720: handlebar roll and top tube bag"],
		["5 Dec", "Ordered a field tote in sand, NB-4170, $80"],
		["9 Dec", "NB-4170 delivered"],
	],
	c6: [
		["19 Dec", "Ordered a pannier and a handlebar roll, NB-4219, $193"],
		["21 Dec", "NB-4219 shipped, due 28 Dec"],
	],
	c7: [
		["21 Nov", "Ordered a field tote and a top tube bag, NB-4098, $118"],
		["25 Nov", "NB-4098 delivered"],
	],
};
