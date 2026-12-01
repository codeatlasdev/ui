import { defineGroup } from "../catalog.js";

// QrCode (#1136).
export const qrCode = defineGroup("qrCode", {
	en: {
		label: "QR code",
		loading: "Generating the code",
		expired: "This code expired",
		refresh: "Generate a new code",
		tooLong: "The text is too long for a QR code",
	},
	"pt-BR": {
		label: "Código QR",
		loading: "Gerando o código",
		expired: "Este código expirou",
		refresh: "Gerar novo código",
		tooLong: "O texto é longo demais para um código QR",
	},
});
