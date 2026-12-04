/** The keyboard highlight of an option (#1671): a fill in `--ca-focus-ring`, the label in `--ca-focus-ring-contrast`. */
export const ringColors = () => {
	const probe = document.createElement("i");
	document.body.append(probe);
	probe.style.backgroundColor = "var(--ca-focus-ring)";
	const fill = getComputedStyle(probe).backgroundColor;
	probe.style.backgroundColor = "var(--ca-focus-ring-contrast)";
	const text = getComputedStyle(probe).backgroundColor;
	probe.remove();
	return { fill, text };
};
