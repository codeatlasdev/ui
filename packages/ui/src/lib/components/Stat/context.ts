/** Internal: KpiCard sets it so the Stat inside renders the documented `ca-kpi__*` classes and its card-wide
 * link, button or error (#2492). Not exported from the package. */
export const KPI_CONTEXT = Symbol("ca-kpi");

export interface KpiContext {
	readonly href?: string;
	readonly target?: string | null;
	readonly onclick?: (event: MouseEvent) => void;
	readonly linkLabel?: string;
	readonly error?: boolean | string;
	readonly onretry?: () => void;
}
