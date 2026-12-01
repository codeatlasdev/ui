import { defineGroup } from "../catalog.js";

// OnboardingChecklist and Tip (#1166).
export const onboarding = defineGroup("onboarding", {
	en: {
		title: "Get started",
		progress: (done: number, total: number) => `${done} of ${total}`,
		progressLabel: "Setup progress",
		start: "Start",
		done: "Done",
		dismiss: "Dismiss",
		allDone: "All steps done",
	},
	"pt-BR": {
		title: "Primeiros passos",
		progress: (done, total) => `${done} de ${total}`,
		progressLabel: "Progresso da configuração",
		start: "Começar",
		done: "Concluído",
		dismiss: "Dispensar",
		allDone: "Todos os passos concluídos",
	},
});
