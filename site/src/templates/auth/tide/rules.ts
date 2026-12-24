/** The new-password rules, each answered as the person types. */
export function passwordRules(value: string, email: string) {
	const name = email.split("@")[0]?.toLowerCase() ?? "";
	return [
		{ id: "length", label: "At least 10 characters", met: value.length >= 10 },
		{
			id: "case",
			label: "Upper and lower case letters",
			met: /[a-z]/.test(value) && /[A-Z]/.test(value),
		},
		{ id: "number", label: "A number", met: /\d/.test(value) },
		{
			id: "email",
			label: "Not your email name",
			met: value !== "" && (name.length < 3 || !value.toLowerCase().includes(name)),
		},
	];
}
