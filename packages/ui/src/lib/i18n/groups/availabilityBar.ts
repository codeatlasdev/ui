import { defineGroup } from "../catalog.js";

// AvailabilityBar (#1462).
export const availabilityBar = defineGroup("availabilityBar", {
	en: {
		name: "Availability",
		status: { up: "Available", degraded: "Degraded", down: "Unavailable", gap: "No data" },
		summary: (name: string, parts: string) => `${name}: ${parts}`,
		part: (status: string, percent: string) => `${status} ${percent}`,
		empty: "No data",
	},
	"pt-BR": {
		name: "Disponibilidade",
		status: { up: "Disponível", degraded: "Degradado", down: "Indisponível", gap: "Sem dados" },
		summary: (name, parts) => `${name}: ${parts}`,
		part: (status, percent) => `${status} ${percent}`,
		empty: "Sem dados",
	},
});
