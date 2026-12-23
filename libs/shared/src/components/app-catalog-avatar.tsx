import type { HTMLAttributes } from "react";
import { Avatar, AvatarFallback, AvatarImage } from "@semoss/ui/avatar";
import { cn } from "@semoss/ui/utils";
import { buildInitials } from "@semoss/utility/text";
import { useCatalogImageUrl } from "../hooks/use-catalog-image";
import { getAppCatalogAvatarStyle } from "./icon-utils";

interface AppCatalogAvatarProps
	extends Omit<HTMLAttributes<HTMLDivElement>, "style" | "children"> {
	/** App / project name used for the initials and their deterministic colors. */
	name: string;
	/** Image mode is the default; initials mode keeps the letter-and-color avatar. */
	mode?: "image" | "initials";
	/** Saved project ID used to load uploaded, stock, or system-managed artwork. */
	projectId?: string;
	/** Optional image URL, such as a bundled system-app SVG; takes precedence over projectId. */
	imageUrl?: string;
	/** Tailwind classes for the wrapper (sizing, rounding, etc.). */
	className?: string;
}

// Two letters fit every avatar size; a long name would otherwise overflow it.
const MAX_INITIALS = 2;

/**
 * A themed project image with initials while loading, unavailable, or explicitly requested. It is
 * square unless `className` rounds it, and the image and initials both follow that rounding.
 */
export const AppCatalogAvatar = ({
	name,
	mode = "image",
	projectId,
	imageUrl,
	className,
	...rest
}: AppCatalogAvatarProps) => {
	const label = name || "App";
	const projectImageUrl = useCatalogImageUrl(
		"PROJECT",
		mode === "image" && !imageUrl ? (projectId ?? "") : "",
	);
	const src = mode === "image" ? imageUrl || projectImageUrl : undefined;

	return (
		<Avatar
			key={src || "initials"}
			// the caller's rounding clips the image too; Avatar's own parts are circles
			className={cn(
				"overflow-hidden rounded-none font-semibold",
				className,
			)}
			render={<div aria-hidden="true" {...rest} />}
		>
			{src && (
				<AvatarImage
					src={src}
					alt=""
					className="rounded-none object-cover"
				/>
			)}
			<AvatarFallback
				className="rounded-none"
				style={getAppCatalogAvatarStyle(label)}
			>
				{buildInitials(label, MAX_INITIALS)}
			</AvatarFallback>
		</Avatar>
	);
};
