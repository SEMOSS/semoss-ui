import { Box, Text, useApp } from "ink";
import { useEffect } from "react";
import { deleteCredentials, listProfiles } from "../auth/store.js";

export function Logout({
	profile = "default",
	all = false,
}: {
	profile?: string;
	all?: boolean;
}) {
	const { exit } = useApp();

	useEffect(() => {
		async function signOut() {
			const profiles = all ? listProfiles() : [profile];
			for (const name of profiles) {
				try {
					await deleteCredentials(name);
					console.log(`Logged out of profile "${name}".`);
				} catch (err) {
					process.exitCode = 1;
					console.error(
						`Logout failed for "${name}":`,
						err instanceof Error ? err.message : String(err),
					);
				}
			}
			exit();
		}
		void signOut();
	}, [all, exit, profile]);

	return (
		<Box>
			<Text> </Text>
		</Box>
	);
}
