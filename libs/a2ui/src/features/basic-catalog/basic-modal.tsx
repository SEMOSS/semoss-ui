import { createComponentImplementation } from "@a2ui/react";
import { ModalApi } from "@a2ui/web_core/v1_0";
import { useState } from "react";
import { useTranslation } from "@semoss/i18n";
import {
	Dialog,
	DialogContent,
	DialogDescription,
	DialogTitle,
} from "@semoss/ui/dialog";
import { renderChild } from "../catalog/catalog-children";
import type { A2uiComponentProps } from "../catalog/catalog-types";

const api = ModalApi;

// The trigger is any component, usually a button; a click inside it opens the dialog.
function Modal({ props, buildChild }: A2uiComponentProps<typeof api>) {
	const { t } = useTranslation("a2ui");
	const [open, setOpen] = useState(false);

	return (
		<>
			{/* biome-ignore lint/a11y/noStaticElementInteractions: the trigger child is the focusable control; this only catches its click */}
			<div
				role="presentation"
				className="w-fit max-w-full"
				onClick={() => setOpen(true)}
			>
				{renderChild(buildChild, props.trigger)}
			</div>
			<Dialog open={open} onOpenChange={setOpen}>
				<DialogContent closeLabel={t("close")}>
					<DialogTitle className="sr-only">
						{t("modalTitle")}
					</DialogTitle>
					<DialogDescription className="sr-only">
						{t("modalTitle")}
					</DialogDescription>
					{renderChild(buildChild, props.content)}
				</DialogContent>
			</Dialog>
		</>
	);
}

/** The `Modal` catalog entry. */
export const basicModal = createComponentImplementation(api, Modal);
