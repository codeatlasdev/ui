/** Attributes a caller may add to a dialog button; variant, loading state, label and click stay owned by the dialog. */
export interface ButtonExtras {
	id?: string;
	class?: string;
	size?: "sm" | "md" | "lg";
	"aria-label"?: string;
	"aria-describedby"?: string;
	[data: `data-${string}`]: string | number | boolean | undefined;
}
