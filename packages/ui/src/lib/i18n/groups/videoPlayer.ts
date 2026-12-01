import { defineGroup } from "../catalog.js";

// VideoPlayer and VideoCard (#721).
export const videoPlayer = defineGroup("videoPlayer", {
	en: {
		label: "Video",
		play: "Play",
		pause: "Pause",
		mute: "Mute",
		unmute: "Unmute",
		captions: "Captions",
		language: "Caption language",
		rate: (r: string) => `Playback speed ${r}`,
		fullscreen: "Full screen",
		exitFullscreen: "Exit full screen",
		close: "Close video",
		seek: "Seek",
		position: (now: string, total: string) => `${now} of ${total}`,
		chapter: (title: string) => `chapter ${title}`,
		loading: "Loading video…",
		error: "This video is not available",
		card: (title: string, length: string) =>
			length ? `Play video: ${title}, ${length}` : `Play video: ${title}`,
		cardLength: (length: string) => length,
	},
	"pt-BR": {
		label: "Vídeo",
		play: "Reproduzir",
		pause: "Pausar",
		mute: "Silenciar",
		unmute: "Ativar som",
		captions: "Legendas",
		language: "Idioma da legenda",
		rate: (r: string) => `Velocidade ${r}`,
		fullscreen: "Tela cheia",
		exitFullscreen: "Sair da tela cheia",
		close: "Fechar vídeo",
		seek: "Posição",
		position: (now: string, total: string) => `${now} de ${total}`,
		chapter: (title: string) => `capítulo ${title}`,
		loading: "Carregando vídeo…",
		error: "Este vídeo não está disponível",
		card: (title: string, length: string) =>
			length ? `Reproduzir vídeo: ${title}, ${length}` : `Reproduzir vídeo: ${title}`,
		cardLength: (length: string) => length,
	},
});
