import { defineGroup } from "../catalog.js";

// HelpOffer (#1223): the words a person sees when the page senses they are stuck. One table per language,
// one line per signal; no line promises a person on the other end.
export const helpOffer = defineGroup("helpOffer", {
	en: {
		label: "Help",
		rageClick: "This does not seem to respond. Want a hand?",
		invalidSubmit: "Some fields need a fix before this goes through. Want help filling it in?",
		disabledClick: "This is not available right now. Want help finding out why?",
		accept: "Get help",
		dismiss: "Not now",
	},
	"pt-BR": {
		label: "Ajuda",
		rageClick: "Parece que isso não está respondendo. Quer ajuda?",
		invalidSubmit:
			"Alguns campos precisam de ajuste para o envio passar. Quer ajuda para preencher?",
		disabledClick: "Isso não está disponível agora. Quer ajuda para entender o motivo?",
		accept: "Pedir ajuda",
		dismiss: "Agora não",
	},
});
