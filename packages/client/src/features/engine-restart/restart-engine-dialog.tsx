import { useState } from "react";
import { restartEngine } from "@semoss/sdk";
import { useSessionInsight } from "@semoss/sdk/react";
import { Alert, AlertDescription } from "@semoss/ui/alert";
import { Button } from "@semoss/ui/button";
import {
	Dialog,
	DialogContent,
	DialogDescription,
	DialogFooter,
	DialogHeader,
	DialogTitle,
} from "@semoss/ui/dialog";
import { Spinner } from "@semoss/ui/spinner";
import { toast } from "@semoss/ui/toast";
import { getErrorMessage } from "@semoss/utility/error";

interface RestartEngineDialogProps {
	/** Whether the dialog is open */
	open: boolean;
	/** The engine to restart */
	engineId: string;
	/** The engine's name */
	engineName: string;
	/** What the catalog calls this kind of engine, such as "Model" */
	engineLabel: string;
	/** Called when the dialog closes, with true after the engine was restarted */
	onClose: (restarted?: boolean) => void;
}

/**
 * Confirms and restarts an engine: closes it on every server, stopping the
 * python process it owns, so its next use opens it again from its current
 * files. Owners only.
 */
export const RestartEngineDialog = ({
	open,
	engineId,
	engineName,
	engineLabel,
	onClose,
}: RestartEngineDialogProps) => {
	const { insightId } = useSessionInsight();
	const [isRestarting, setIsRestarting] = useState(false);
	const [error, setError] = useState<string | null>(null);
	const label = engineLabel.toLowerCase();

	const handleClose = (restarted?: boolean) => {
		setError(null);
		onClose(restarted);
	};

	const handleRestart = async () => {
		setIsRestarting(true);
		setError(null);
		let warnings: string[];
		try {
			({ warnings } = await restartEngine(engineId, insightId));
		} catch (e: unknown) {
			setError(getErrorMessage(e, `Could not restart the ${label}`));
			setIsRestarting(false);
			return;
		}
		setIsRestarting(false);
		toast.add({
			type: "success",
			title: `Restarted ${engineName}. Its next use starts it with its current files.`,
		});
		for (const warning of warnings) {
			toast.add({ type: "warning", title: warning });
		}
		handleClose(true);
	};

	return (
		<Dialog
			open={open}
			onOpenChange={(isOpen) => {
				if (!isOpen && !isRestarting) {
					handleClose();
				}
			}}
		>
			<DialogContent showCloseButton={!isRestarting}>
				<DialogHeader>
					<DialogTitle className="text-base leading-6 font-medium">
						Restart {engineLabel}
					</DialogTitle>
					<DialogDescription>
						Restarting closes{" "}
						<span className="text-foreground font-medium">
							{engineName}
						</span>{" "}
						on every server and stops its Python process, along with
						anything it is running for anyone right now. Its next
						use starts it again with its current files and settings,
						so changes to its files take effect.
					</DialogDescription>
				</DialogHeader>
				{error ? (
					<Alert variant="destructive">
						<AlertDescription>{error}</AlertDescription>
					</Alert>
				) : null}
				<DialogFooter>
					<Button
						type="button"
						variant="outline"
						disabled={isRestarting}
						onClick={() => handleClose()}
					>
						Cancel
					</Button>
					<Button
						type="button"
						disabled={isRestarting}
						onClick={handleRestart}
						data-testid="restartEngineDialog-restart-btn"
					>
						{isRestarting ? <Spinner className="size-4" /> : null}
						{isRestarting
							? "Restarting..."
							: `Restart ${engineLabel}`}
					</Button>
				</DialogFooter>
			</DialogContent>
		</Dialog>
	);
};
