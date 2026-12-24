import { Badge } from "@semoss/ui/badge";
import {
	getTagLabel,
	getTagTone,
	getTagVariant,
	normalizeTagArray,
} from "@/utility";

interface CatalogTagsProps {
	/** Tags to render as badges */
	tags?: string[] | string;
	/** Empty-state text when no tags exist */
	emptyText?: string;
}

export const CatalogTags = ({ tags, emptyText = "None" }: CatalogTagsProps) => {
	const normalizedTags = normalizeTagArray(tags)
		.map((tag) => tag.trim())
		.filter((tag) => tag !== "");

	if (normalizedTags.length === 0) {
		return <div className="text-muted-foreground text-sm">{emptyText}</div>;
	}

	return (
		<div className="flex flex-wrap gap-2">
			{normalizedTags.map((tag) => (
				<Badge
					key={tag}
					variant={getTagVariant(tag)}
					tone={getTagTone(tag)}
				>
					{getTagLabel(tag)}
				</Badge>
			))}
		</div>
	);
};
