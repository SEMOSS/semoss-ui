import { X } from "lucide-react";
import type { AccessPerson } from "@semoss/sdk";
import { useIsCurrentLogin } from "@semoss/shared";
import { Button } from "@semoss/ui/button";
import { IdentityIcon } from "@/features/team-type/identity-icon";

/** Props for {@link AccessPersonChip}. */
export interface AccessPersonChipProps {
	/** The person picked */
	person: AccessPerson;
	/** Called to take the person out of the picks */
	onRemove: () => void;
	/** Disables the remove button */
	disabled?: boolean;
}

/**
 * A person picked to add, as one small chip: the logo of their login, which
 * tells apart two people with the same name, then their name and a button
 * that takes them out. Their email and id are in its title.
 */
export const AccessPersonChip = ({
	person,
	onRemove,
	disabled = false,
}: AccessPersonChipProps) => {
	const isCurrentLogin = useIsCurrentLogin();
	const label = person.name || person.email || person.id;
	const details = [person.email, `id: ${person.id}`]
		.filter((detail) => detail && detail !== label)
		.join(", ");

	return (
		<span
			className="bg-secondary flex h-7 max-w-60 min-w-0 items-center gap-1.5 rounded-full border pr-0.5 pl-2 text-sm"
			title={details ? `${label} (${details})` : label}
		>
			<IdentityIcon
				category="USER"
				type={person.type}
				isCurrentLogin={isCurrentLogin(person.type, person.id)}
				className="size-4"
			/>
			<span className="truncate">{label}</span>
			<Button
				type="button"
				variant="ghost"
				size="icon-sm"
				className="size-6 rounded-full"
				disabled={disabled}
				aria-label={`Remove ${label}`}
				onClick={onRemove}
			>
				<X className="size-3.5" aria-hidden />
			</Button>
		</span>
	);
};
