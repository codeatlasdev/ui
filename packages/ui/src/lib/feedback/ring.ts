/** A buffer of the newest `max` items: pushing past it drops the oldest. */
export interface Ring<T> {
	push(item: T): void;
	/** A copy, oldest first. */
	items(): T[];
	clear(): void;
}

export function createRing<T>(max: number): Ring<T> {
	let list: T[] = [];
	return {
		push(item) {
			list.push(item);
			if (list.length > max) list.shift();
		},
		items: () => list.slice(),
		clear() {
			list = [];
		},
	};
}
