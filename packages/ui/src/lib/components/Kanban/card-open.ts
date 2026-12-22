// `Kanban onopen`: which click or key on a card body opens the card.

/** Controls a card snippet may draw of its own: a press on one is theirs. */
const OWN = "a[href], button, input, select, textarea, label, summary, [role='button']";

/** The id of the card a plain click opens: on the body of a card that is not a link, outside its own controls. */
export function openedByClick(e: MouseEvent): string | undefined {
	const target = e.target as Element;
	const body = target.closest(".ca-kanban__body");
	if (!body || body.tagName === "A" || e.defaultPrevented) return;
	const control = target.closest(OWN);
	if (control && control !== body && body.contains(control)) return;
	return body.closest<HTMLElement>("[data-card-id]")?.dataset.cardId;
}

/** Enter opens a card that is not a link; Space too when the board cannot move cards (there is nothing to lift). */
export const openedByKey = (e: KeyboardEvent, body: Element, canMove: boolean) =>
	body.tagName !== "A" && !e.repeat && (e.key === "Enter" || (e.key === " " && !canMove));
