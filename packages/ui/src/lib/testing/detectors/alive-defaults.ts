// The names and thresholds of the measures of emptiness: data only, so the dev overlay lists them before it loads their code.

/** The measures of `auditAlive` that are not `DETECTORS` (R10 and R2): findings under these ids. */
export const ALIVE_MEASURES = ["long-page", "dead-area"] as const;

export const EMPTINESS = {
	/** `dead-area` (R2): the largest empty rectangle of the first desktop screen, as a share of it. */
	deadAreaShare: 1 / 3,
	/** `long-page` (R10): the page height, in screens, from which it is too long to find what matters. */
	maxScreens: 2.5,
};
