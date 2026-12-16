import { ImportTile } from "@semoss/shared";
import { Badge } from "@semoss/ui/badge";
import { getImportInitials } from "../shared/import-form.utils";

interface DatabaseCardProps {
	/** The database type: its name, its logo, and whether it can be picked yet. */
	database: { name: string; icon: string; disable: boolean };
	/** Called when the card is clicked, unless the database type is disabled. */
	onSelect: () => void;
}

/**
 * A database type on the Connect to Database page, drawn as the shared import tile with the
 * type's logo, or its initials when it has none. A disabled type reads Coming Soon and cannot be opened.
 */
export const DatabaseCard = ({ database, onSelect }: DatabaseCardProps) => (
	<ImportTile
		title={database.name}
		icon={database.icon || undefined}
		initials={getImportInitials(database.name)}
		badge={
			database.disable ? (
				<Badge variant="secondary" className="ms-auto">
					Coming Soon
				</Badge>
			) : undefined
		}
		onSelect={onSelect}
		disabled={database.disable}
		testId={`database-card-${database.name}`}
	/>
);
