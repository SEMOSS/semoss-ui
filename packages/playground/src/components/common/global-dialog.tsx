import { observer } from "mobx-react-lite";
import type React from "react";
import { useTranslation } from "@semoss/i18n";
import { Button } from "@semoss/ui/button";
import {
	Dialog,
	DialogContent,
	DialogFooter,
	DialogHeader,
	DialogTitle,
} from "@semoss/ui/dialog";
import { useCacheState } from "@semoss/ui/hooks/use-cache-state";
import { useRoot } from "@/hooks";

export const GlobalDialog: React.FC<{ onAcknowledge?: () => void }> = observer(
	({ onAcknowledge }) => {
		const { t } = useTranslation("common");
		const { root } = useRoot();
		const { announcement } = root.theme;
		const [visible, setVisible] = useCacheState(
			true,
			`global-dialog--${announcement.key}`,
		);

		if (!announcement.key || !visible) {
			return null;
		}

		return (
			<Dialog open={visible}>
				<DialogContent
					className="max-h-[90dvh] grid-rows-[auto_1fr_auto] overflow-hidden sm:max-w-3xl"
					showCloseButton={false}
				>
					<DialogHeader>
						<DialogTitle>{announcement.title}</DialogTitle>
					</DialogHeader>
					<div
						className="overflow-y-auto"
						// biome-ignore lint/security/noDangerouslySetInnerHtml: read from theme db we control
						dangerouslySetInnerHTML={{
							__html: announcement.content,
						}}
					/>
					<DialogFooter>
						<Button
							variant="default"
							onClick={() => {
								setVisible(false);
								onAcknowledge?.();
							}}
						>
							{t("navigation.acknowledge")}
						</Button>
					</DialogFooter>
				</DialogContent>
			</Dialog>
		);
	},
);
