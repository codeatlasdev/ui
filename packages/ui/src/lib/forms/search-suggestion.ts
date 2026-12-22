/** A suggestion a search step can offer. */
export interface SearchSuggestion {
	value: string;
	label: string;
	/** A second line that tells same names apart. Not stored, not matched by Enter. */
	sublabel?: string;
	/** A document number (CPF/CNPJ) the suggestion is found by, in any formatting. */
	digits?: string;
}
