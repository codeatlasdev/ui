import { defineGroup } from "../catalog.js";

const changes = (n: number, one: string, other: string) => `${n} ${n === 1 ? one : other}`;

export const offline = defineGroup("offline", {
	en: {
		updateTitle: "A new version is available",
		updateBody: "Reload to get the latest changes.",
		reload: "Reload",
		reloadAnyway: "Reload anyway",
		notNow: "Not now",
		unsaved: "You have unsaved changes. Reloading will lose them.",
		offline: "You are offline",
		offlineQueued: (n: number) =>
			`You are offline. ${changes(n, "change", "changes")} will be sent when you are back.`,
		reconnecting: "Reconnecting…",
		syncing: (n: number) => `Syncing ${changes(n, "change", "changes")}…`,
		sending: "Sending…",
		notSent: "Not sent.",
		retry: "Try again",
		discard: "Discard",
	},
	"pt-BR": {
		updateTitle: "Há uma nova versão",
		updateBody: "Recarregue para ver as últimas mudanças.",
		reload: "Recarregar",
		reloadAnyway: "Recarregar mesmo assim",
		notNow: "Agora não",
		unsaved: "Você tem alterações não salvas. Recarregar vai perdê-las.",
		offline: "Você está sem conexão",
		offlineQueued: (n: number) =>
			`Você está sem conexão. ${changes(n, "alteração será enviada", "alterações serão enviadas")} quando voltar.`,
		reconnecting: "Reconectando…",
		syncing: (n: number) => `Sincronizando ${changes(n, "alteração", "alterações")}…`,
		sending: "Enviando…",
		notSent: "Não enviado.",
		retry: "Tentar de novo",
		discard: "Descartar",
	},
});
