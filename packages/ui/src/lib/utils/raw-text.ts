/**
 * The texts a person should never read as a title or a label: a bare identifier. One list, read by the
 * `raw-text` detector (`@codeatlasdev/ui/testing/detectors`; the regular expressions travel to the page as
 * evaluate arguments, which Playwright serialises) and by `Screen`'s dev warning for a title that looks like an id.
 *
 * A UUID; two or more lowercase words joined by `_` or `-` (`user_profile`, `user-profile-card`);
 * a hex id of 16 digits or more. Prose, single words and anything with a space never match.
 */
export const RAW_TEXT: readonly RegExp[] = [
	/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i,
	/^[a-z][a-z0-9]*([_-][a-z0-9]+)+$/,
	/^[0-9a-f]{16,}$/i,
];

/** A short hex id, the form of a record id cut for display (`d1f21275`): 8 or more hex digits mixing digits and letters. */
const SHORT_ID = /^(?=\D*\d)(?=\d*[a-fA-F])[0-9a-fA-F]{8,}$/;

/** True when `text` (trimmed) is a bare identifier, not text for a person: what the detector flags, and a short hex id. */
export const looksLikeId = (text: string): boolean => {
	const s = text.trim();
	return RAW_TEXT.some((r) => r.test(s)) || SHORT_ID.test(s);
};
