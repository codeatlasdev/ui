import { defineGroup } from "../catalog.js";

// Voice and video rooms: StageGrid, StageTile, CallControls (#668).
export const room = defineGroup("room", {
	en: {
		stage: "Participants",
		callControls: "Call controls",
		live: "LIVE",
		speaking: "speaking",
		muted: "microphone off",
		deafened: "deafened",
		liveShare: "live screen share",
		speakingNow: (name: string) => `${name} is speaking`,
		fullscreen: "Full screen",
		exitFullscreen: "Exit full screen",
		pip: "Picture in picture",
		more: (n: number) => `${n} more ${n === 1 ? "participant" : "participants"}`,
	},
	"pt-BR": {
		stage: "Participantes",
		callControls: "Controles da chamada",
		live: "AO VIVO",
		speaking: "falando",
		muted: "microfone desligado",
		deafened: "áudio desativado",
		liveShare: "compartilhamento de tela ao vivo",
		speakingNow: (name) => `${name} está falando`,
		fullscreen: "Tela cheia",
		exitFullscreen: "Sair da tela cheia",
		pip: "Picture in picture",
		more: (n) => `mais ${n} ${n === 1 ? "participante" : "participantes"}`,
	},
});
