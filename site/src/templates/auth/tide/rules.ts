/** The new-password rules, each answered as the person types. */
export function passwordRules(value: string, email: string) {
	const name = email.split("@")[0]?.toLowerCase() ?? "";
	return [
		{ label: "At least 10 characters", met: value.length >= 10 },
		{ label: "Upper and lower case letters", met: /[a-z]/.test(value) && /[A-Z]/.test(value) },
		{ label: "A number", met: /\d/.test(value) },
		{
			label: "Not your email name",
			met: value !== "" && (name.length < 3 || !value.toLowerCase().includes(name)),
		},
	];
}
