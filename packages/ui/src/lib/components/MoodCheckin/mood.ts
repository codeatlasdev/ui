import { Angry, Frown, Laugh, Meh, Smile } from "@lucide/svelte";
import type { Component } from "svelte";

export type MoodTone = "danger" | "warning" | "neutral" | "info" | "success";

export interface MoodItem {
	value: string;
	label: string;
	icon: Component<{ size?: number }>;
	tone: MoodTone;
}

/** The five default steps, worst first, named by the active locale. */
export const moodSteps = (labels: {
	awful: string;
	bad: string;
	okay: string;
	good: string;
	great: string;
}): MoodItem[] => [
	{ value: "awful", label: labels.awful, icon: Angry, tone: "danger" },
	{ value: "bad", label: labels.bad, icon: Frown, tone: "warning" },
	{ value: "okay", label: labels.okay, icon: Meh, tone: "neutral" },
	{ value: "good", label: labels.good, icon: Smile, tone: "info" },
	{ value: "great", label: labels.great, icon: Laugh, tone: "success" },
];
