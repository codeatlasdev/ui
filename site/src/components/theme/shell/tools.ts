// The few choices of the studio, in the order of the dock.
import { AppWindow, Palette, Sparkles, SquareRoundCorner, Type, Zap } from "@lucide/svelte";

export const TOOLS = [
	{ id: "themes", label: "Themes", title: "Themes", icon: Sparkles },
	{ id: "colour", label: "Colour", title: "Colour", icon: Palette },
	{ id: "shape", label: "Shape", title: "Shape and size", icon: SquareRoundCorner },
	{ id: "type", label: "Type", title: "Type", icon: Type },
	{ id: "surface", label: "Surface", title: "Surface", icon: AppWindow },
	{ id: "motion", label: "Motion", title: "Motion", icon: Zap },
] as const;

export type ToolId = (typeof TOOLS)[number]["id"];
