// Only for a search with no results: a word that starts no word of the docs is read as the nearest one.

/**
 * Whole words one letter off: wrong, missing, extra, or swapped with its neighbour. The first letter is taken
 * as right: people rarely miss it. A term is letters and digits, so nothing in it needs escaping.
 */
function near(term: string) {
	const any = "[^ ]";
	const variants: string[] = [];
	for (let i = 1; i <= term.length; i++) {
		const head = term.slice(1, i);
		const tail = term.slice(i + 1);
		variants.push(head + any + term.slice(i));
		if (i === term.length) break;
		variants.push(head + any + tail, head + tail);
		if (tail) variants.push(head + term[i + 1] + term[i] + term.slice(i + 2));
	}
	return new RegExp(` ${term[0]}(?:${variants.join("|")})(?![^ ])`);
}

/**
 * The terms with their typos read, or `undefined` when there is nothing to read differently. Short words are
 * left alone: one letter turns them into any other. Each text has a space before every word; the first
 * texts given win a tie.
 */
export function withoutTypos(asked: string[], texts: () => string[]) {
	let changed = false;
	const read = asked.map((term) => {
		// A pasted text is not a typo, and its pattern grows with the square of its length.
		if (term.length < 4 || term.length > 32) return term;
		const all = texts();
		const start = ` ${term}`;
		if (all.some((t) => t.includes(start))) return term;
		const close = near(term);
		for (const t of all) {
			const hit = close.exec(t);
			if (!hit) continue;
			changed = true;
			return hit[0].slice(1);
		}
		return term;
	});
	return changed ? read : undefined;
}
