import { useState } from "react";
import type { AccessPerson } from "@semoss/sdk";
import { Button } from "@semoss/ui/button";
import { AccessPersonChip } from "./access-person-chip";

/** Picks shown before the rest fold into a "+N people" button */
const MAX_SHOWN_PICKS = 8;

/** Props for {@link AccessPersonPicks}. */
export interface AccessPersonPicksProps {
	/** The people picked, in the order they were picked */
	people: AccessPerson[];
	/** Called to take a person out of the picks */
	onRemove: (person: AccessPerson) => void;
	/** Disables taking people out */
	disabled?: boolean;
}

/**
 * The people picked to add, as small chips that pile up across the width they
 * are given. Past a few, the rest fold into a "+N people" button that shows
 * them all, so the picks keep to a line or two. Shows nothing when no one is
 * picked.
 */
export const AccessPersonPicks = ({
	people,
	onRemove,
	disabled = false,
}: AccessPersonPicksProps) => {
	const [isShowingAll, setIsShowingAll] = useState(false);
	// the last place goes to the "+N people" button
	const shown =
		isShowingAll || people.length <= MAX_SHOWN_PICKS
			? people
			: people.slice(0, MAX_SHOWN_PICKS - 1);
	const hiddenCount = people.length - shown.length;

	if (people.length === 0) {
		return null;
	}

	return (
		<ul aria-label="People picked" className="flex flex-wrap gap-1.5">
			{shown.map((person) => (
				<li key={`${person.type}:${person.id}`} className="min-w-0">
					<AccessPersonChip
						person={person}
						disabled={disabled}
						onRemove={() => onRemove(person)}
					/>
				</li>
			))}
			{people.length > MAX_SHOWN_PICKS ? (
				<li>
					<Button
						type="button"
						variant="ghost"
						size="sm"
						className="h-7 rounded-full px-2.5"
						onClick={() => setIsShowingAll(hiddenCount > 0)}
					>
						{hiddenCount > 0
							? `+${hiddenCount} people`
							: "Show less"}
					</Button>
				</li>
			) : null}
		</ul>
	);
};
