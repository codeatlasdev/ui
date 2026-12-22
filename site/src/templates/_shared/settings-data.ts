// Sample data of the Settings template.
export const langOpts = [
	{ value: "en", label: "English" },
	{ value: "pt", label: "Portuguese" },
	{ value: "es", label: "Spanish" },
];

export const sessions = [
	{ device: "Chrome on macOS", ip: "192.168.1.42", last: "Now", current: true },
	{ device: "Safari on iPhone", ip: "192.168.1.100", last: "2 hr ago", current: false },
	{ device: "Firefox on Linux", ip: "10.0.0.55", last: "Sep 20, 09:11", current: false },
];

export const members = [
	{ name: "Ana Lima", email: "ana@acme.com", role: "Admin", status: "active" },
	{ name: "Carlos Melo", email: "carlos@apex.io", role: "Editor", status: "active" },
	{ name: "Diana Kwan", email: "diana@nova.dev", role: "Viewer", status: "pending" },
	{ name: "Eduardo S.", email: "edu@mesh.ai", role: "Editor", status: "active" },
];

export const tzOpts = [
	{ value: "america-sao-paulo", label: "America/Sao_Paulo (UTC-3)" },
	{ value: "america-new-york", label: "America/New_York (UTC-4)" },
	{ value: "europe-london", label: "Europe/London (UTC+1)" },
	{ value: "asia-tokyo", label: "Asia/Tokyo (UTC+9)" },
];
export const roleOpts = [
	{ value: "Admin", label: "Admin" },
	{ value: "Editor", label: "Editor" },
	{ value: "Viewer", label: "Viewer" },
];
