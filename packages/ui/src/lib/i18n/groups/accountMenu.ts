import { defineGroup } from "../catalog.js";

export const accountMenu = defineGroup("accountMenu", {
	en: {
		/** Name of the avatar button that opens the account menu; `name` is the person. */
		trigger: (name: string) => `Account menu, ${name}`,
		/** Title of the account sheet and name of the account list. */
		title: "Account",
		theme: "Theme",
		light: "Light",
		dark: "Dark",
		system: "System",
		signOut: "Sign out",
		confirmTitle: "Sign out?",
		confirmDescription: "You will need to sign in again to use the app.",
	},
	"pt-BR": {
		trigger: (name) => `Menu da conta, ${name}`,
		title: "Conta",
		theme: "Tema",
		light: "Claro",
		dark: "Escuro",
		system: "Sistema",
		signOut: "Sair",
		confirmTitle: "Sair da conta?",
		confirmDescription: "Você precisará entrar de novo para usar o app.",
	},
});
