/**
 * Find the first error in the output of compiling an app's Java. The file's
 * folder on the server is left out.
 *
 * @param output - The compiler's output, or the messages holding it.
 * @return The file, line and message, or undefined when there is no error.
 */
export const getJavaCompileError = (output: unknown): string | undefined => {
	const text = Array.isArray(output)
		? output.join("\n")
		: String(output ?? "");
	const line = text.split("\n").find((entry) => entry.startsWith("[ERROR]"));
	return line
		?.replace("[ERROR]", "")
		.trim()
		.replace(/^\S*\//, "");
};
