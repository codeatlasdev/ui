/**
 * Puts the scheme on `<html>`. The page turns at once: no transition until the new colours are painted (`.ca-init`,
 * base.css), since a button that faded behind the page looked disabled halfway.
 */
export function writeScheme(dark: boolean): void {
	const { classList } = document.documentElement;
	if (classList.contains("dark") === dark) return;
	classList.add("ca-init");
	requestAnimationFrame(() => requestAnimationFrame(() => classList.remove("ca-init")));
	classList.toggle("dark", dark);
}
