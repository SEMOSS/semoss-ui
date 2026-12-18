import { spawnSync } from "node:child_process";
import { join } from "node:path";

/** Pass data over private pipes, never through arguments, shell interpolation or files. */
export function windowsProtection(
	operation: "Protect" | "Unprotect",
	value: string,
) {
	if (process.platform !== "win32" || !process.env.SystemRoot) {
		throw new Error("Persistent native login requires Windows.");
	}
	const executable = join(
		process.env.SystemRoot,
		"System32",
		"WindowsPowerShell",
		"v1.0",
		"powershell.exe",
	);
	const script = `
		$ErrorActionPreference = 'Stop'
		Add-Type -AssemblyName System.Security
		$data = [Convert]::FromBase64String([Console]::In.ReadToEnd())
		$result = [Security.Cryptography.ProtectedData]::${operation}($data, $null, [Security.Cryptography.DataProtectionScope]::CurrentUser)
		[Console]::Out.Write([Convert]::ToBase64String($result))
	`;
	const protect = operation === "Protect";
	const result = spawnSync(
		executable,
		["-NoProfile", "-NonInteractive", "-Command", script],
		{
			input: protect ? Buffer.from(value).toString("base64") : value,
			encoding: "utf8",
			windowsHide: true,
			timeout: 15000,
		},
	);
	if (result.status !== 0 || !result.stdout) {
		throw new Error(
			`Windows could not ${operation.toLowerCase()} the native session for this user.`,
		);
	}
	return protect
		? result.stdout
		: Buffer.from(result.stdout, "base64").toString();
}
