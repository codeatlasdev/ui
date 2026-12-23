import type { Conversation, Message } from "./types";

type Row = [Message["kind"], string, string, string];
const thread = (id: string, rows: Row[]): Message[] =>
	rows.map(([kind, by, time, text], i) => ({ id: `${id}-${i}`, kind, by, time, text }));

export const conversations = (): Conversation[] => [
	{
		id: "c1",
		customer: "Priya Raman",
		subject: "Buckle cracked on my pannier",
		queue: "us",
		waited: 220,
		time: "10:40",
		assignee: null,
		messages: thread("c1", [
			[
				"in",
				"Priya Raman",
				"10:38",
				"Hi, the top buckle on one of my Harbour panniers cracked this morning. I've only used it for eight days.",
			],
			[
				"in",
				"Priya Raman",
				"10:40",
				"I ride to work with it, so is there a quick fix? Happy to fit a part myself.",
			],
		]),
	},
	{
		id: "c2",
		customer: "Marcus Oyelaran",
		subject: "Change the address before it ships",
		queue: "us",
		waited: 95,
		time: "12:45",
		assignee: "noor",
		messages: thread("c2", [
			[
				"in",
				"Marcus Oyelaran",
				"12:45",
				"Could you send NB-4231 to my office instead? 14 Corn Street, Bristol BS1 1HT. I'm away from home from tomorrow.",
			],
			[
				"note",
				"Noor",
				"12:52",
				"Warehouse label prints at 16:00. Change it in the courier portal before then.",
			],
		]),
	},
	{
		id: "c3",
		customer: "Sofia Lindqvist",
		subject: "Is the handlebar roll waterproof?",
		queue: "us",
		waited: 48,
		time: "13:32",
		assignee: null,
		messages: thread("c3", [
			[
				"in",
				"Sofia Lindqvist",
				"13:32",
				"I love my roll top. Is the handlebar roll made of the same fabric? It rains a lot on my route.",
			],
		]),
	},
	{
		id: "c4",
		customer: "Daniel Kowalczyk-Featherstonehaugh",
		subject: "Says delivered, nothing here",
		queue: "us",
		waited: 22,
		time: "13:58",
		assignee: "theo",
		messages: thread("c4", [
			[
				"in",
				"Daniel Kowalczyk-Featherstonehaugh",
				"13:58",
				"The tracking says delivered at 11:02 but there is nothing at my door or with my neighbours.",
			],
		]),
	},
	{
		id: "c5",
		customer: "Hana Sato",
		subject: "Swap the tote for the moss colour",
		queue: "them",
		waited: 0,
		time: "13:15",
		assignee: "noor",
		messages: thread("c5", [
			[
				"in",
				"Hana Sato",
				"09:05",
				"The sand tote is lighter than I expected. Can I exchange it for moss?",
			],
			[
				"out",
				"Noor Haddad",
				"13:15",
				"Of course. I've emailed you a prepaid label. The moss one ships as soon as the courier scans yours.",
			],
		]),
	},
	{
		id: "c6",
		customer: "Luis Ferreira",
		subject: "Invoice with company VAT number",
		queue: "them",
		waited: 0,
		time: "11:30",
		assignee: "ines",
		messages: thread("c6", [
			[
				"in",
				"Luis Ferreira",
				"10:12",
				"I need an invoice for NB-4219 in my company's name, please.",
			],
			["out", "Ines Moreau", "11:30", "Happy to. What is the registered name and VAT number?"],
		]),
	},
	{
		id: "c7",
		customer: "Amara Okafor",
		subject: "Discount code did not apply",
		queue: "closed",
		waited: 0,
		time: "22 Dec",
		assignee: "ines",
		messages: thread("c7", [
			["in", "Amara Okafor", "22 Dec", "The WINTER10 code did nothing at checkout last month."],
			["out", "Ines Moreau", "22 Dec", "You're right, sorry. I've refunded $11.00 to your card."],
			["event", "Ines", "22 Dec", "Ines closed the conversation"],
		]),
	},
];
