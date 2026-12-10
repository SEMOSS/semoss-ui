import { toast } from "@semoss/ui/toast";

/**
 * A save the server refused leaves the page showing a change it does not hold. Say so, then read the owner's
 * data again once the queued saves finish, so the page shows what is saved. Only if that read fails too is a
 * page reload left to the owner.
 */
export async function recoverFromFailedSave(
	message: string,
	settled: () => Promise<void>,
	reload: () => Promise<void>,
): Promise<void> {
	toast.add({
		type: "error",
		title: `Could not save: ${message}. Showing what is saved instead.`,
	});
	try {
		await settled();
		await reload();
	} catch {
		toast.add({
			type: "error",
			title: "Could not read your saved data.",
			actionProps: {
				children: "Reload",
				onClick: () => window.location.reload(),
			},
		});
	}
}
