/**
 * The accessible name of a button that shows a chosen value (`Select`, `Combobox`): its label followed by that value,
 * so a screen reader says "Expires in, 24 hours" however the field is named: a visible or hidden `label`
 * (`${id}-label`), `aria-labelledby`, or `aria-label` (rendered as a hidden `${id}-name` span, since
 * `aria-labelledby` takes ids only). The value is the trigger's `${id}-value` (#1904; WCAG 2.5.3, label in name).
 *
 * `labelledby` is undefined when the field has no name of its own; the component then keeps its fallback.
 * `nameText` is the text of the hidden `${id}-name` span to render, when there is one.
 */
export function valueTriggerName(
	id: string,
	by: { label?: string; ariaLabelledby?: string; ariaLabel?: string }
): { labelledby?: string; nameText?: string } {
	if (by.label) return { labelledby: `${id}-label ${id}-value` };
	if (by.ariaLabelledby) return { labelledby: `${by.ariaLabelledby} ${id}-value` };
	if (by.ariaLabel) return { labelledby: `${id}-name ${id}-value`, nameText: by.ariaLabel };
	return {};
}
