/**
 * The texts a person should never read as a title or a label: a bare identifier. One list, read by the
 * `raw-text` detector (`@codeatlasdev/ui/testing/detectors`; the regular expressions travel to the page as
 * evaluate arguments, which Playwright serialises) and by `Screen`'s dev warning for a title that looks like an id.
 *
 * A UUID; two or more lowercase words joined by `_` or `-` (`user_profile`, `user-profile-card`); a hex id of
 * 16 digits or more; a short hex id, the form of a record id cut for display (`d1f21275`): 8 or more hex digits
 * mixing digits and letters, so `deadbeef` and `12345678` are left alone. Prose, single words and anything with
 * a space never match.
 */
export const RAW_TEXT: readonly RegExp[] = [
	/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i,
	/^[a-z][a-z0-9]*([_-][a-z0-9]+)+$/,
	/^[0-9a-f]{16,}$/i,
	/^(?=\D*\d)(?=\d*[a-f])[0-9a-f]{8,}$/i,
];

/** True when `text` (trimmed) is a bare identifier, not text for a person. */
export const looksLikeId = (text: string): boolean => {
	const s = text.trim();
	return RAW_TEXT.some((r) => r.test(s));
};
