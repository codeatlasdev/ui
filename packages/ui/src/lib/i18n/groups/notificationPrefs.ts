import { defineGroup } from "../catalog.js";

// QuietHoursField, ChannelLevels and DeviceList (#1161).
export const notificationPrefs = defineGroup("notificationPrefs", {
	en: {
		quietHours: "Quiet hours",
		quietHoursHint: "Mute notifications during these hours.",
		from: "From",
		until: "Until",
		nextDay: "Ends the next day",
		mustDiffer: "Start and end must differ",
		levels: { all: "All", important: "Mentions", off: "Off" },
		channels: "Channels",
		thisDevice: "This device",
		disable: "Disable",
		disableDevice: (name: string) => `Disable ${name}`,
		devices: "Devices",
		noDevices: "No devices yet",
	},
	"pt-BR": {
		quietHours: "Horário silencioso",
		quietHoursHint: "Silencia as notificações nestes horários.",
		from: "De",
		until: "Até",
		nextDay: "Termina no dia seguinte",
		mustDiffer: "O início e o fim devem ser diferentes",
		levels: { all: "Todas", important: "Menções", off: "Desligado" },
		channels: "Canais",
		thisDevice: "Este dispositivo",
		disable: "Desativar",
		disableDevice: (name) => `Desativar ${name}`,
		devices: "Dispositivos",
		noDevices: "Nenhum dispositivo ainda",
	},
});
