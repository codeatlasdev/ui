/** What the loaded rows reserve in a `ListSkeleton` / `CardListSkeleton`. */
export interface SkeletonRowsProps {
	/** Rows. Default 5. */
	rows?: number;
	/** Reserve the description line of the loaded rows. */
	description?: boolean;
	/** Reserve the leading icon of the loaded rows. */
	icon?: boolean;
	/** Reserve the trailing chevron. */
	chevron?: boolean;
}
