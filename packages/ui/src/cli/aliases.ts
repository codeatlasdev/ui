// Names people write from other kits and the platform, to what does the job here (#2422). `check`, the MCP tools and
// `codeatlas-ui component` read this one table before spelling distance, which stays for typos.

/** `[target, how]`: the export that replaces the name, and what of it to use. */
export const ALIASES: Readonly<Record<string, readonly [string, string]>> = {
	Input: ["TextField", "a labelled text input"],
	SearchInput: ["SearchField", "clear button, hotkey and debounce"],
	ConfirmDialog: ["AlertDialog", "`onconfirm`, `destructive`, `pending`"],
	PageHeader: ["PageShell", "its title, subtitle and actions are the page header"],
	CardHeader: ["Card", "the `title` prop and `headerActions` snippet"],
	CardTitle: ["Card", "the `title` prop"],
	CardDescription: ["Card", "the `subtitle` prop"],
	CardContent: ["Card", "its children are the body"],
	CardAction: ["Card", "the `headerActions` snippet"],
	createUnsavedGuard: ["createDirtyGuard", "ask before leaving with unsaved changes"],
	ColorInput: ["ColorField", "swatch, text input, contrast readout"],
	NativeList: ["SettingGroup", "rows are `SettingItem`"],
	ListRow: ["SettingItem", "inside a `SettingGroup`"],
	DropArea: ["FileUpload", "drop, paste and pick"],
	TagInput: ["Combobox", "`multiple`"],
	MultiSelect: ["Combobox", "`multiple`"],
	ProgressBar: ["Progress", "one bar, with `tone`"],
	Table: ["SimpleTable", "rows and columns; `DataTable` to sort and select"],
	QueryState: ["Boundary", "loading, empty, error and ready of one load"],
	NotFound: ["ErrorPage", "`status={404}`"],
	BackLink: ["PageShell", "its back link"],
	PageTabs: ["Tabs", "below the title of a `PageShell`"],
	StatusBadge: ["Badge", "a tone per state"],
	SideDrawer: ["Sheet", "a panel from the side"],
	formatMoney: ["formatCurrency", "`formatMoneyCompact` for axes and tiles"],
	useDebounced: ["Debounced", "a value that settles"],
	setSearchParams: ["writeUrlState", "state kept in the URL"],
};

const key = (s: string) => s.toLowerCase().replace(/[\s_-]/g, "");

const BY_KEY = new Map(Object.entries(ALIASES).map(([name, to]) => [key(name), to]));

export const aliasOf = (name: string) => BY_KEY.get(key(name));

/** `Use \`PageShell\` (its title, ... ).` */
export const aliasFix = ([target, how]: readonly [string, string]) => `Use \`${target}\` (${how}).`;
