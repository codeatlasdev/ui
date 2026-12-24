/** BottomNav's built-in "More" panel, loaded when the app is idle: the shell's first paint does not carry it. */
export const morePanel = { load: () => import("./BottomNavMoreDialog.svelte") };
