import { defineGroup } from "../catalog.js";

// StoryRail and StoryViewer (#1163).
export const stories = defineGroup("stories", {
	en: {
		rail: "Stories",
		unseen: "new story",
		seen: "seen",
		viewer: "Story",
		close: "Close",
		pause: "Pause",
		play: "Play",
		previous: "Previous story",
		next: "Next story",
		progress: "Story progress",
		position: (n: number, total: number) => `Story ${n} of ${total}`,
	},
	"pt-BR": {
		rail: "Stories",
		unseen: "story novo",
		seen: "visto",
		viewer: "Story",
		close: "Fechar",
		pause: "Pausar",
		play: "Continuar",
		previous: "Story anterior",
		next: "Próximo story",
		progress: "Progresso do story",
		position: (n: number, total: number) => `Story ${n} de ${total}`,
	},
});
