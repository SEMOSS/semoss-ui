import { type ReactNode, useEffect, useId } from "react";
import { Popover, PopoverContent } from "@semoss/ui/popover";

/** Base UI handles viewport collisions; Lexical retains caret focus and option navigation. */
export function RoomComposerSlashMenu({
	anchor,
	children,
}: {
	anchor: HTMLElement;
	children: ReactNode;
}) {
	const id = useId();
	useEffect(() => {
		// Lexical's listbox is the aria-controls target; its options live in the collision-aware portal.
		anchor.setAttribute("aria-owns", id);
		return () => anchor.removeAttribute("aria-owns");
	}, [anchor, id]);
	return (
		<Popover open modal={false}>
			<PopoverContent
				id={id}
				role="presentation"
				side="top"
				align="start"
				className="max-h-64 w-72 overflow-y-auto p-1"
				anchor={anchor}
				initialFocus={false}
				finalFocus={false}
			>
				{children}
			</PopoverContent>
		</Popover>
	);
}
