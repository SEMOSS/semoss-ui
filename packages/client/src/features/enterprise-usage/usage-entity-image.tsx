import {
	AppCatalogAvatar,
	EngineSubtypeIcon,
	MemberAvatar,
	useIsCurrentLogin,
} from "@semoss/shared";
import type { UsageEntity, UsageFilterDimension } from "./usage.types";

/** Props for {@link UsageEntityImage}. */
export interface UsageEntityImageProps {
	/** What the entity is, which picks its image. */
	dimension: UsageFilterDimension;
	/** The person, app or engine shown. */
	entity: UsageEntity;
}

/**
 * The small image before an entity's name: a person's avatar with their login's
 * logo at its corner, an app's picture or an engine's logo.
 */
export function UsageEntityImage({ dimension, entity }: UsageEntityImageProps) {
	const isCurrentLogin = useIsCurrentLogin();
	if (dimension === "user")
		return (
			<MemberAvatar
				name={entity.name}
				type={entity.type}
				isCurrentLogin={isCurrentLogin(entity.type, entity.id)}
				size="sm"
			/>
		);
	if (dimension === "app")
		return (
			<AppCatalogAvatar
				projectId={entity.id}
				name={entity.name}
				className="size-6 shrink-0 rounded text-xs"
			/>
		);
	return (
		<EngineSubtypeIcon
			engineType={entity.type}
			engineSubtype={entity.subtype}
			alt=""
			className="size-6 shrink-0 object-contain"
		/>
	);
}
