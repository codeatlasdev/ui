// Screens the studio can preview. Each id maps to one component in `./screens/`.

export type ScreenId = "dashboard" | "list" | "settings" | "landing";

export const SCREENS: { id: ScreenId; label: string }[] = [
	{ id: "dashboard", label: "Dashboard" },
	{ id: "list", label: "People" },
	{ id: "settings", label: "Settings" },
	{ id: "landing", label: "Landing" },
];
