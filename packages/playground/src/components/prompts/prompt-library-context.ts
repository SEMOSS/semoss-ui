/** Converts legacy HTML break tags in stored prompt contexts to plain-text line breaks. */
export const normalizePromptContext = (context: string): string =>
	context.replace(/<br\s*\/?>/gi, "\n");
