/**
 * Whether the harness may write `docs/ax-eval/<date>-<label>.{md,json}`. A recorded evaluation is the number the
 * next skill change is compared with, so a smoke or a trial run never replaces one by accident: an existing report
 * needs `--overwrite`, and the label `baseline` needs to be given on the command line, never come from a default.
 */
export function assertCanWrite(o: {
	label: string;
	labelGiven: boolean;
	overwrite: boolean;
	exists: boolean;
}): void {
	if (o.label === "baseline" && !o.labelGiven)
		throw new Error("the label `baseline` is only written with --label baseline given explicitly");
	if (o.exists && !o.overwrite)
		throw new Error(
			`docs/ax-eval/ already exists for this date and label "${o.label}": pass --overwrite to replace it, or use another --label`
		);
}
