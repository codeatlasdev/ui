/** `AppShellLayout`'s crash reporting. */
export interface ShellCrashProps {
	/**
	 * A screen that throws while rendering shows "Try again" inside the shell (`CrashBoundary`); report it here.
	 * Without it an `Error` goes to `reportError`.
	 */
	onerror?: (error: unknown) => void;
}
