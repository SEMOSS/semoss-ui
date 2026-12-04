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
		if (all) {
			const profiles = listProfiles();
			for (const p of profiles) deleteCredentials(p);
			console.log(`Logged out of ${profiles.length} profile(s).`);
		} else {
			deleteCredentials(profile);
			console.log(`Logged out of profile "${profile}".`);
		}
		exit();
	}, [all, exit, profile]);

	return (
		<Box>
			<Text> </Text>
		</Box>
	);
}
