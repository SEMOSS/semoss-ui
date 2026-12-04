import { Box, Text, useInput } from "ink";

export function TextInput({
	label,
	value,
	onChange,
	onSubmit,
	secret = false,
	placeholder,
}: {
	label: string;
	value: string;
	onChange: (v: string) => void;
	onSubmit: (v: string) => void;
	secret?: boolean;
	placeholder?: string;
}) {
	useInput((input, key) => {
		if (key.return) {
			onSubmit(value);
			return;
		}
		if (key.backspace || key.delete) {
			onChange(value.slice(0, -1));
			return;
		}
		if (!key.ctrl && !key.meta && input) {
			onChange(value + input);
		}
	});

	const display = secret
		? "•".repeat(value.length)
		: value || placeholder || "";

	return (
		<Box>
			<Text bold>{label}: </Text>
			<Text color={!value && placeholder ? "gray" : undefined}>
				{display}
			</Text>
			<Text color="cyan" bold>
				█
			</Text>
		</Box>
	);
}
