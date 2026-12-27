import { Plus } from "lucide-react";
import { type ReactNode, useId, useState } from "react";
import type { AccessPerson } from "@semoss/sdk";
import { Button } from "@semoss/ui/button";
import { H4, Muted } from "@semoss/ui/typography";
import { cn } from "@semoss/ui/utils";
import { AccessPersonPicker } from "./access-person-picker";
import { AccessPersonPicks } from "./access-person-picks";
import {
	type BringInAccessItem,
	BringInAccessMenu,
} from "./bring-in-access-menu";

/** Props for {@link AddPeopleBar}. */
export interface AddPeopleBarProps {
	/** What adding people does here, under the title */
	description: string;
	/** The ways to bring access in from elsewhere, in the Bring In Access menu */
	menuItems: BringInAccessItem[];
	/** Whether the organization's Microsoft directory can be searched too */
	isDirectoryAvailable: boolean;
	/** Whether the changes already list a person, so they cannot be added twice */
	isStaged: (person: AccessPerson) => boolean;
	/** Called with the people to add, in the order they were picked */
	onAdd: (people: AccessPerson[]) => void;
	/** Disables adding people by name */
	disabled?: boolean;
	/**
	 * Controls between the picker and Add, such as the level people are added
	 * with, so the row reads as one sentence
	 */
	children?: ReactNode;
	/** A line under the row, such as why a control is off */
	note?: ReactNode;
	/** Classes for the bar */
	className?: string;
}

/**
 * The Add People bar above a list of access changes: pick people by name or
 * email, then add them all at once with the controls beside the button, or
 * bring them in from elsewhere through the Bring In Access menu. The people
 * picked line up under the whole row, across the bar's width. It sits above
 * the list, so the people added show up in it right away and the list keeps
 * its whole width.
 */
export const AddPeopleBar = ({
	description,
	menuItems,
	isDirectoryAvailable,
	isStaged,
	onAdd,
	disabled = false,
	children,
	note,
	className,
}: AddPeopleBarProps) => {
	const titleId = useId();
	const errorId = useId();
	const [selected, setSelected] = useState<AccessPerson[]>([]);
	const [error, setError] = useState<string | null>(null);

	const updateSelected = (people: AccessPerson[]) => {
		setSelected(people);
		setError(null);
	};

	const handleAdd = () => {
		const people = selected.filter((person) => !isStaged(person));
		if (people.length === 0) {
			setError("Pick at least one person to add");
			return;
		}
		onAdd(people);
		setSelected([]);
		setError(null);
	};

	return (
		<section
			aria-labelledby={titleId}
			className={cn(
				"bg-card border-edge @container flex flex-col gap-3 rounded-3xl border p-4 shadow-xs",
				className,
			)}
		>
			<div className="flex items-start justify-between gap-4">
				<div className="flex min-w-0 flex-1 flex-col gap-1">
					<H4 id={titleId}>Add People</H4>
					<Muted>{description}</Muted>
				</div>
				<div className="shrink-0">
					<BringInAccessMenu items={menuItems} />
				</div>
			</div>
			<div className="flex flex-col gap-2">
				<div className="flex flex-col gap-2 @2xl:flex-row @2xl:items-start">
					<div className="min-w-0 flex-1">
						<AccessPersonPicker
							selected={selected}
							onSelectedChange={updateSelected}
							isDirectoryAvailable={isDirectoryAvailable}
							isStaged={isStaged}
							disabled={disabled}
							invalid={error !== null}
							describedBy={error ? errorId : undefined}
						/>
					</div>
					<div className="flex flex-wrap items-center gap-2">
						{children}
						<Button
							type="button"
							disabled={disabled}
							onClick={handleAdd}
							data-testid="addPeopleBar-add-btn"
						>
							<Plus className="size-4" aria-hidden />
							{selected.length > 1
								? `Add ${selected.length}`
								: "Add"}
						</Button>
					</div>
				</div>
				<AccessPersonPicks
					people={selected}
					disabled={disabled}
					onRemove={(person) =>
						updateSelected(
							selected.filter(
								(item) =>
									item.type !== person.type ||
									item.id !== person.id,
							),
						)
					}
				/>
			</div>
			{error ? (
				<p
					id={errorId}
					role="alert"
					className="text-destructive text-sm"
				>
					{error}
				</p>
			) : null}
			{note}
		</section>
	);
};
