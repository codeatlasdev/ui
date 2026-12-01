import { defineGroup } from "../catalog.js";

// CountdownRing (#1125). `remaining` is spoken at a threshold, so it carries the unit.
export const countdownRing = defineGroup("countdownRing", {
	en: {
		label: "Time left",
		expired: "Expired",
		remaining: (seconds: number) => `${seconds} ${seconds === 1 ? "second" : "seconds"} left`,
		expiredAnnouncement: "Time is up",
	},
	"pt-BR": {
		label: "Tempo restante",
		expired: "Expirado",
		remaining: (seconds: number) =>
			`${seconds} ${seconds === 1 ? "segundo restante" : "segundos restantes"}`,
		expiredAnnouncement: "O tempo acabou",
	},
});
