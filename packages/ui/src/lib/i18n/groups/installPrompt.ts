import { defineGroup } from "../catalog.js";

// Names of systems and browsers: the same in every language.
const systems = {
	ios: "iPhone",
	ipados: "iPad",
	android: "Android",
	macos: "macOS",
	windows: "Windows",
	linux: "Linux",
	chromeos: "ChromeOS",
	unknown: "",
};
const browsers = {
	chrome: "Chrome",
	edge: "Edge",
	firefox: "Firefox",
	safari: "Safari",
	samsung: "Samsung Internet",
	opera: "Opera",
	unknown: "",
};

export const installPrompt = defineGroup("installPrompt", {
	en: {
		title: "Install this app",
		description: "Add it to your home screen for quick access, full screen and offline use.",
		install: "Install",
		dismiss: "Dismiss install prompt",
		iosShare: "Tap Share in the browser toolbar.",
		iosAdd: 'Choose "Add to Home Screen".',
		notNow: "Not now",
		never: "Don't show again",
		installFailed: "Could not start the installation.",
		guide: "How to install",
		where: (browser: string, system: string) => `${browser} on ${system}`,
		steps: {
			"browser-share": "Tap Share next to the address bar, or in the browser menu.",
			"confirm-add": "Tap Add, at the top right.",
			menu: "Open the browser menu, the three dots.",
			"install-app": 'Choose "Install app" (or "Add to Home screen").',
			"confirm-install": "Confirm with Install.",
			"address-icon": "Click the install icon at the end of the address bar.",
			"mac-share": "Click Share in the Safari toolbar.",
			"add-dock": 'Choose "Add to Dock".',
		},
		systems,
		browsers,
		welcome: {
			title: "App installed",
			description:
				"You opened it from your home screen. It now works like any other app on this device.",
			close: "Got it",
		},
	},
	"pt-BR": {
		title: "Instalar este app",
		description: "Adicione à tela inicial para acesso rápido, tela cheia e uso offline.",
		install: "Instalar",
		dismiss: "Dispensar convite de instalação",
		iosShare: "Toque em Compartilhar na barra do navegador.",
		iosAdd: 'Escolha "Adicionar à Tela de Início".',
		notNow: "Agora não",
		never: "Não mostrar mais",
		installFailed: "Não foi possível iniciar a instalação.",
		guide: "Como instalar",
		where: (browser, system) => `${browser} no ${system}`,
		steps: {
			"browser-share": "Toque em Compartilhar ao lado do endereço, ou no menu do navegador.",
			"confirm-add": "Toque em Adicionar, no canto superior direito.",
			menu: "Abra o menu do navegador, os três pontos.",
			"install-app": 'Escolha "Instalar app" (ou "Adicionar à tela inicial").',
			"confirm-install": "Confirme em Instalar.",
			"address-icon": "Clique no ícone de instalar, no fim da barra de endereço.",
			"mac-share": "Clique em Compartilhar na barra de ferramentas do Safari.",
			"add-dock": 'Escolha "Adicionar ao Dock".',
		},
		systems,
		browsers,
		welcome: {
			title: "App instalado",
			description:
				"Você abriu pela tela inicial. Agora ele funciona como qualquer outro app deste aparelho.",
			close: "Entendi",
		},
	},
});
