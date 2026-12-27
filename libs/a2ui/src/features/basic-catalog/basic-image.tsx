import { createComponentImplementation } from "@a2ui/react";
import { ImageApi } from "@a2ui/web_core/v1_0";
import { useState } from "react";
import { useTranslation } from "@semoss/i18n";
import { Muted } from "@semoss/ui/typography";
import { cn } from "@semoss/ui/utils";
import { toDisplayText } from "@semoss/utility/text";
import type { A2uiComponentProps } from "../catalog/catalog-types";
import { MediaGateBox } from "../media/media-gate";
import { classifyMediaUrl } from "../media/media-policy";

const api = ImageApi;

const FIT_CLASSES = {
	contain: "object-contain",
	cover: "object-cover",
	fill: "object-fill",
	none: "object-none",
	scaleDown: "object-scale-down",
} as const;

const VARIANT_CLASSES = {
	icon: "size-6",
	avatar: "size-10 rounded-full",
	smallFeature: "h-24 w-24",
	mediumFeature: "h-40 w-full",
	largeFeature: "h-64 w-full",
	header: "h-48 w-full",
} as const;

// The URL is classified first: a remote host loads only after the reader allows it, and a
// refused URL shows a note instead of a broken picture.
function Image({ props }: A2uiComponentProps<typeof api>) {
	const { t } = useTranslation("a2ui");
	const [failed, setFailed] = useState(false);
	const source = classifyMediaUrl(props.url, "image");

	return (
		<MediaGateBox source={source}>
			{failed || source.kind === "blocked" ? (
				<Muted>{t("mediaFailed")}</Muted>
			) : (
				<img
					src={source.url}
					alt={toDisplayText(props.description)}
					referrerPolicy="no-referrer"
					loading="lazy"
					onError={() => setFailed(true)}
					className={cn(
						"max-w-full",
						FIT_CLASSES[props.fit ?? "fill"],
						VARIANT_CLASSES[props.variant ?? "mediumFeature"],
					)}
				/>
			)}
		</MediaGateBox>
	);
}

/** The `Image` catalog entry. */
export const basicImage = createComponentImplementation(api, Image);
