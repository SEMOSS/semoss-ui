const escapeHtml = (text: string): string =>
	text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

/** Teams drops the line breaks and runs of spaces of a plain text body, so send what was typed as html. */
export function teamsMessageHtml(text: string): string {
	return text
		.replace(/\r\n?/g, "\n")
		.split("\n")
		.map((line) =>
			escapeHtml(line)
				.replace(/\t/g, "    ")
				.replace(/^ +/, (lead) => "&nbsp;".repeat(lead.length))
				.replace(
					/ {2,}/g,
					(run) => ` ${"&nbsp;".repeat(run.length - 1)}`,
				),
		)
		.join("<br>");
}

/** A list argument as the model gives it: several values, or one comma separated value. */
export function listArgument(value: unknown): string[] {
	const items = Array.isArray(value)
		? value
		: typeof value === "string"
			? value.split(",")
			: [];
	return items
		.filter((item): item is string => typeof item === "string")
		.map((item) => item.trim())
		.filter(Boolean);
}
