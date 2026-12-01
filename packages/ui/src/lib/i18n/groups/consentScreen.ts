import { defineGroup } from "../catalog.js";

// ConsentScreen and its parts (#1236): presentation only, the words of an "allow this app" screen.
export const consentScreen = defineGroup("consentScreen", {
	en: {
		title: (app: string, product: string) => `Connect ${app} to ${product}`,
		link: (app: string, product: string) => `${app} to ${product}`,
		unverifiedTitle: "Unverified app",
		unverified: (host: string) =>
			`${host} is not on the list of verified apps. Continue only if you started this connection and trust it.`,
		returnTo: "You will go back to",
		publishedBy: "Published by",
		permissions: "This app will be able to",
		risk: { low: "Low risk", medium: "Medium risk", high: "High risk" },
		allow: "Allow",
		deny: "Deny",
		success: (app: string) => `${app} is connected. Taking you back…`,
		promisesLabel: "Security promises",
		promiseRevoke: "You can remove access at any time",
		promisePassword: "Your password is never shared with the app",
	},
	"pt-BR": {
		title: (app: string, product: string) => `Conectar ${app} ao ${product}`,
		link: (app: string, product: string) => `${app} para ${product}`,
		unverifiedTitle: "App não verificado",
		unverified: (host: string) =>
			`${host} não está na lista de apps verificados. Continue só se você iniciou esta conexão e confia nele.`,
		returnTo: "Você volta para",
		publishedBy: "Publicado por",
		permissions: "Este app poderá",
		risk: { low: "Risco baixo", medium: "Risco médio", high: "Risco alto" },
		allow: "Permitir",
		deny: "Negar",
		success: (app: string) => `${app} conectado. Levando você de volta…`,
		promisesLabel: "Promessas de segurança",
		promiseRevoke: "Você pode remover o acesso quando quiser",
		promisePassword: "Sua senha nunca é compartilhada com o app",
	},
});
