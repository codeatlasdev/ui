/**
 * The total to show, `undefined` while the first page of a server table loads: there is none yet, and "0 results" would
 * be a false answer, read out too (#2736). Once an answer came, a refresh keeps it, zero included.
 */
export function knownTotal(total: () => number, loading: () => boolean | undefined) {
	let answered = $state(false);
	$effect(() => {
		if (!loading()) answered = true;
	});
	return () => (total() || answered || !loading() ? total() : undefined);
}
