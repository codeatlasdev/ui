/** Whether a page outside the shell (`PageFrame mode="page"`) hides the stage, with `data-ca-stage="hidden"` on `<html>`. */
export class PageStage {
	hidden = $state(false);

	constructor(staged: () => boolean) {
		$effect(() => {
			if (!staged()) return;
			const root = document.documentElement;
			const read = () => (this.hidden = root.getAttribute("data-ca-stage") === "hidden");
			read();
			const mo = new MutationObserver(read);
			mo.observe(root, { attributes: true, attributeFilter: ["data-ca-stage"] });
			return () => mo.disconnect();
		});
	}
}
