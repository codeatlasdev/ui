import { defineGroup } from "../catalog.js";

export const sortableList = defineGroup("sortableList", {
	en: {
		/** Name of the drag handle of a row; `label` is the row's name. */
		move: (label: string) => `Move ${label}`,
		/** Name of the menu button that reorders without dragging; `label` is the row's name. */
		reorder: (label: string) => `Reorder ${label}`,
		moveUp: "Move up",
		moveDown: "Move down",
		moveFirst: "Move to the top",
		moveLast: "Move to the bottom",
		/** Menu item that opens the dialog to type a position. */
		moveToPosition: "Move to position…",
		/** Title of that dialog; `label` is the row's name. */
		moveToPositionTitle: (label: string) => `Move ${label} to position`,
		position: "Position",
		/** Help under the position field. */
		positionHint: (total: number) => `A number from 1 to ${total}.`,
		moveConfirm: "Move",
		cancel: "Cancel",
		/** Name of the menu button when the list adds its own actions to the reorder ones. */
		more: (label: string) => `More actions for ${label}`,
		/** Spoken after a menu move: "Stage 2 moved to position 1 of 4." */
		moved: (label: string, position: number, total: number) =>
			`${label} moved to position ${position} of ${total}.`,
	},
	"pt-BR": {
		move: (label) => `Mover ${label}`,
		reorder: (label) => `Reordenar ${label}`,
		moveUp: "Mover para cima",
		moveDown: "Mover para baixo",
		moveFirst: "Mover para o topo",
		moveLast: "Mover para o fim",
		moveToPosition: "Mover para a posição…",
		moveToPositionTitle: (label) => `Mover ${label} para a posição`,
		position: "Posição",
		positionHint: (total) => `Um número de 1 a ${total}.`,
		moveConfirm: "Mover",
		cancel: "Cancelar",
		more: (label) => `Mais ações de ${label}`,
		moved: (label, position, total) => `${label} movido para a posição ${position} de ${total}.`,
	},
});
