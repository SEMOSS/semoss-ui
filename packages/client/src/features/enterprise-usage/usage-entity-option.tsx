import { PersonIdentity } from "@semoss/shared";
import type { UsageEntity, UsageFilterDimension } from "./usage.types";
import { UsageEntityImage } from "./usage-entity-image";

/** Props for {@link UsageEntityOption}. */
export interface UsageEntityOptionProps {
	/** What the entity is, which picks how it is shown. */
	dimension: UsageFilterDimension;
	/** The person, app or engine the choice is. */
	entity: UsageEntity;
}

/**
 * One choice in an entity filter's list. A person is shown as everywhere people
 * are listed (`PersonIdentity`), and an app or an engine as its image, its name
 * and its id, each on one line with the whole of it in its title.
 */
export function UsageEntityOption({
	dimension,
	entity,
}: UsageEntityOptionProps) {
	if (dimension === "user")
		return (
			<PersonIdentity
				name={entity.name}
				type={entity.type}
				id={entity.id}
				className="flex-1"
			/>
		);
	return (
		<>
			<UsageEntityImage dimension={dimension} entity={entity} />
			<span className="flex min-w-0 flex-1 flex-col">
				<span className="truncate font-medium" title={entity.name}>
					{entity.name}
				</span>
				<span
					className="text-muted-foreground truncate text-xs"
					title={entity.id}
				>
					id: {entity.id}
				</span>
			</span>
		</>
	);
}
