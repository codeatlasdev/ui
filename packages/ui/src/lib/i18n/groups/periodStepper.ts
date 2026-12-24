import { defineGroup } from "../catalog.js";

export const periodStepper = defineGroup("periodStepper", {
	en: {
		previous: {
			day: "Previous day",
			week: "Previous week",
			month: "Previous month",
			year: "Previous year",
		},
		next: { day: "Next day", week: "Next week", month: "Next month", year: "Next year" },
		choose: {
			day: "Choose a day",
			week: "Choose a week",
			month: "Choose a month",
			year: "Choose a year",
		},
	},
	"pt-BR": {
		previous: {
			day: "Dia anterior",
			week: "Semana anterior",
			month: "Mês anterior",
			year: "Ano anterior",
		},
		next: { day: "Próximo dia", week: "Próxima semana", month: "Próximo mês", year: "Próximo ano" },
		choose: {
			day: "Escolher o dia",
			week: "Escolher a semana",
			month: "Escolher o mês",
			year: "Escolher o ano",
		},
	},
});
