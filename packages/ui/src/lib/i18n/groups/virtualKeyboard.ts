import { defineGroup } from "../catalog.js";

// VirtualKeyboard and PinPad (#1152).
export const virtualKeyboard = defineGroup("virtualKeyboard", {
	en: {
		keyboard: "Keyboard",
		keypad: "Number pad",
		pinKeypad: "PIN pad",
		shift: "Shift",
		space: "Space",
		enter: "Enter",
		backspace: "Delete",
		clear: "Clear all",
		acute: "Acute accent",
		grave: "Grave accent",
		circumflex: "Circumflex accent",
		tilde: "Tilde",
	},
	"pt-BR": {
		keyboard: "Teclado",
		keypad: "Teclado numérico",
		pinKeypad: "Teclado de PIN",
		shift: "Maiúscula",
		space: "Espaço",
		enter: "Enter",
		backspace: "Apagar",
		clear: "Limpar tudo",
		acute: "Acento agudo",
		grave: "Acento grave",
		circumflex: "Acento circunflexo",
		tilde: "Til",
	},
});
