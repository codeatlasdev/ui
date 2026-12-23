/** Answers the team sends often; `first` is the customer's first name. */
export const savedReplies: { label: string; text: (first: string) => string }[] = [
	{
		label: "Spare part on its way",
		text: (n) =>
			`Hi ${n}, sorry about that. A spare buckle goes in today's post, free. It clips in without tools.`,
	},
	{
		label: "Address changed",
		text: (n) =>
			`Done, ${n}. Your parcel now goes to the new address and the tracking link stays the same.`,
	},
	{
		label: "Fabric and care",
		text: (n) =>
			`Hi ${n}, it is the same waxed recycled nylon with taped seams. It handles heavy rain; let it dry open.`,
	},
	{
		label: "Missing parcel",
		text: (n) =>
			`Hi ${n}, I've opened a trace with the courier. If it has not turned up by tomorrow noon we send a new one.`,
	},
];
