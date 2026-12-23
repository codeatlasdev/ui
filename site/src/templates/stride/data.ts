export interface Segment {
	name: string;
	km: number;
	/** Seconds per kilometre. */
	pace: number;
	effort: "easy" | "tempo";
}

/** Wednesday 23 December 2026: 2 km easy, 4 km at tempo, 2 km easy. */
export const today: Segment[] = [
	{ name: "Warm up", km: 2, pace: 350, effort: "easy" },
	{ name: "Tempo", km: 4, pace: 295, effort: "tempo" },
	{ name: "Cool down", km: 2, pace: 350, effort: "easy" },
];
export const todayKm = today.reduce((sum, s) => sum + s.km, 0);
export const todaySeconds = today.reduce((sum, s) => sum + s.km * s.pace, 0);

export const clock = (seconds: number) =>
	`${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, "0")}`;

export interface Day {
	day: string;
	date: number;
	km: number;
	name: string;
	state: "done" | "today" | "ahead" | "rest";
}

export const week: Day[] = [
	{ day: "Mon", date: 21, km: 0, name: "Rest", state: "rest" },
	{ day: "Tue", date: 22, km: 6, name: "Easy run", state: "done" },
	{ day: "Wed", date: 23, km: 8, name: "Tempo run", state: "today" },
	{ day: "Thu", date: 24, km: 0, name: "Rest", state: "rest" },
	{ day: "Fri", date: 25, km: 5, name: "Easy run", state: "ahead" },
	{ day: "Sat", date: 26, km: 0, name: "Rest", state: "rest" },
	{ day: "Sun", date: 27, km: 14, name: "Long run", state: "ahead" },
];

export interface PlanWeek {
	n: number;
	starts: string;
	km: number;
	long: number;
	focus: string;
}

const rows: [string, number, number, string][] = [
	["30 Nov", 24, 10, "Settle into four runs a week"],
	["7 Dec", 27, 11, "A little longer on Sunday"],
	["14 Dec", 30, 12, "First strides after easy runs"],
	["21 Dec", 33, 14, "First real tempo block"],
	["28 Dec", 25, 10, "Recovery week"],
	["4 Jan", 34, 15, "Tempo grows to 5 km"],
	["11 Jan", 37, 16, "Hills on Wednesdays"],
	["18 Jan", 40, 17, "Longest tempo so far"],
	["25 Jan", 30, 12, "Recovery week"],
	["1 Feb", 39, 18, "Race pace inside the long run"],
	["8 Feb", 42, 19, "Two quality days"],
	["15 Feb", 44, 20, "Peak week"],
	["22 Feb", 34, 14, "Recovery week"],
	["1 Mar", 40, 18, "Last big long run"],
	["8 Mar", 30, 12, "Taper"],
	["15 Mar", 29, 21.1, "Race week: Riverside Half on Sunday 21 March"],
];
export const plan: PlanWeek[] = rows.map(([starts, km, long, focus], i) => ({
	n: i + 1,
	starts,
	km,
	long,
	focus,
}));
export const thisWeek = 4;
export const daysToRace = 88;
