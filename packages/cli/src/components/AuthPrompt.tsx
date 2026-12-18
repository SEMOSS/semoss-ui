import { Box, Text } from "ink";
import { useState } from "react";
import type { KeyCredentials } from "../auth/store.js";
import { TextInput } from "./TextInput.js";

type Step = "module" | "accessKey" | "secretKey";

export function AuthPrompt({
	initialServer,
	onDone,
}: {
	initialServer?: string;
	onDone: (creds: KeyCredentials) => void;
}) {
	const [step, setStep] = useState<Step>(
		initialServer ? "accessKey" : "module",
	);
	const [module, setModule] = useState(initialServer ?? "");
	const [accessKey, setAccessKey] = useState("");
	const [inputValue, setInputValue] = useState("");

	function handleSubmit(v: string) {
		if (!v.trim()) return;
		setInputValue("");

		if (step === "module") {
			setModule(v.trim());
			setStep("accessKey");
		} else if (step === "accessKey") {
			setAccessKey(v.trim());
			setStep("secretKey");
		} else {
			const creds: KeyCredentials = {
				module,
				accessKey,
				secretKey: v.trim(),
			};
			onDone(creds);
		}
	}

	return (
		<Box flexDirection="column" gap={1}>
			<Text bold>SEMOSS Login</Text>

			{step !== "module" && <Text color="green">✓ Server: {module}</Text>}
			{step === "secretKey" && (
				<Text color="green">
					✓ Access Key: {"•".repeat(Math.min(accessKey.length, 8))}…
				</Text>
			)}

			{step === "module" && (
				<TextInput
					label="Server URL"
					placeholder="http://localhost:9090/Monolith"
					value={inputValue}
					onChange={setInputValue}
					onSubmit={handleSubmit}
				/>
			)}
			{step === "accessKey" && (
				<TextInput
					label="Access Key"
					value={inputValue}
					onChange={setInputValue}
					onSubmit={handleSubmit}
					secret
				/>
			)}
			{step === "secretKey" && (
				<TextInput
					label="Secret Key"
					value={inputValue}
					onChange={setInputValue}
					onSubmit={handleSubmit}
					secret
				/>
			)}
		</Box>
	);
}
