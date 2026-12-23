// Aldermere, the city Rove opens in. The map, the list and the confirmation all read these rows.
export interface Station {
	x: number;
	y: number;
	bikes: number;
}

export interface Hood {
	value: string;
	label: string;
	opens: string;
	waiting: number;
	/** Outline on the 600 by 900 map. */
	points: string;
	/** viewBox around it, for the phone's close-up. */
	focus: string;
	label_at: [number, number];
	stations: Station[];
}

export const HOODS: Hood[] = [
	{
		value: "north-bank",
		label: "North Bank",
		opens: "12 January",
		waiting: 318,
		points: "60,90 290,70 330,250 250,300 70,270",
		focus: "50 60 290 250",
		label_at: [180, 125],
		stations: [
			{ x: 120, y: 190, bikes: 8 },
			{ x: 240, y: 170, bikes: 12 },
			{ x: 200, y: 260, bikes: 6 },
		],
	},
	{
		value: "linden-park",
		label: "Linden Park",
		opens: "12 January",
		waiting: 204,
		points: "330,100 540,120 560,330 390,350 350,250",
		focus: "320 90 250 270",
		label_at: [450, 150],
		stations: [
			{ x: 410, y: 200, bikes: 10 },
			{ x: 500, y: 280, bikes: 7 },
		],
	},
	{
		value: "old-harbour",
		label: "Old Harbour",
		opens: "19 January",
		waiting: 467,
		points: "50,430 260,450 300,620 180,690 40,640",
		focus: "30 420 280 280",
		label_at: [150, 485],
		stations: [
			{ x: 110, y: 540, bikes: 14 },
			{ x: 225, y: 520, bikes: 9 },
			{ x: 170, y: 630, bikes: 11 },
		],
	},
	{
		value: "station-quarter",
		label: "Station Quarter",
		opens: "19 January",
		waiting: 391,
		points: "280,430 500,420 540,590 320,620",
		focus: "270 410 280 220",
		label_at: [410, 462],
		stations: [
			{ x: 345, y: 520, bikes: 16 },
			{ x: 470, y: 540, bikes: 8 },
		],
	},
	{
		value: "foundry",
		label: "Foundry",
		opens: "2 February",
		waiting: 142,
		points: "200,700 340,650 540,630 560,830 230,850",
		focus: "190 620 380 240",
		label_at: [400, 690],
		stations: [
			{ x: 300, y: 760, bikes: 9 },
			{ x: 460, y: 740, bikes: 5 },
		],
	},
];

export const bikesIn = (hood: Hood) => hood.stations.reduce((t, s) => t + s.bikes, 0);
export const ALL_BIKES = HOODS.reduce((t, h) => t + bikesIn(h), 0);
export const STATIONS = HOODS.reduce((t, h) => t + h.stations.length, 0);
