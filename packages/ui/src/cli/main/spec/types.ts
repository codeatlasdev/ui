export interface CommandSpec {
	/** The command in one paragraph. */
	about: string;
	/** Its plain arguments as usage shows them; a command without this takes none. */
	args?: string;
	options?: Record<string, string>;
	/** The exit code when it could not run (default 1): 2 where 1 means it found something. */
	cannotRun?: 2;
}

/** Of every command that takes `--dir`. */
export const DIR = "project directory (default: cwd)";

/** Of every command that runs the UI guard. */
export const PROFILE =
	'web (default) or native, a desktop or embedded window (Tauri, Electron): drops the phone-browser rules (raw px, 100vh, safe areas, viewport meta, root font size); wins over "profile" in ui-guard.config.json';
