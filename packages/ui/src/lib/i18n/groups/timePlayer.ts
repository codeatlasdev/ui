import { defineGroup } from "../catalog.js";

export const timePlayer = defineGroup("timePlayer", {
	en: {
		play: "Play",
		pause: "Pause",
		previous: "Previous day",
		next: "Next day",
		speed: (days: number) => `${days} ${days === 1 ? "day" : "days"} per second`,
		day: (date: string, count: string) => `${date}: ${count}`,
		window: (from: string, to: string, count: string) => `${from} – ${to}: ${count}`,
		empty: "No days to play",
	},
	"pt-BR": {
		play: "Reproduzir",
		pause: "Pausar",
		previous: "Dia anterior",
		next: "Próximo dia",
		speed: (days) => `${days} ${days === 1 ? "dia" : "dias"} por segundo`,
		day: (date, count) => `${date}: ${count}`,
		window: (from, to, count) => `${from} – ${to}: ${count}`,
		empty: "Nenhum dia para reproduzir",
	},
});
