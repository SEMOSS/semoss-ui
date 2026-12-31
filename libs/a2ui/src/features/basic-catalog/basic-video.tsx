import { createComponentImplementation } from "@a2ui/react";
import { VideoApi } from "@a2ui/web_core/v1_0";
import { useState } from "react";
import { useTranslation } from "@semoss/i18n";
import { Muted } from "@semoss/ui/typography";
import type { A2uiComponentProps } from "../catalog/catalog-types";
import { MediaGateBox } from "../media/media-gate";
import { canLoadMedia, useMediaGate } from "../media/media-gate.context";
import { classifyMediaUrl } from "../media/media-policy";

const api = VideoApi;

// Nothing preloads and nothing plays by itself; the poster is held back like the video.
function Video({ props }: A2uiComponentProps<typeof api>) {
	const { t } = useTranslation("a2ui");
	const { remoteAllowed } = useMediaGate();
	const [failed, setFailed] = useState(false);
	const source = classifyMediaUrl(props.url, "video");
	const poster = classifyMediaUrl(props.posterUrl, "image");

	return (
		<MediaGateBox source={source}>
			{failed || source.kind === "blocked" ? (
				<Muted>{t("mediaFailed")}</Muted>
			) : (
				// biome-ignore lint/a11y/useMediaCaption: the agent supplies no caption track
				<video
					src={source.url}
					poster={
						poster.kind !== "blocked" &&
						canLoadMedia(poster, remoteAllowed)
							? poster.url
							: undefined
					}
					controls
					preload="none"
					playsInline
					crossOrigin="anonymous"
					onError={() => setFailed(true)}
					className="max-w-full rounded-2xl"
				/>
			)}
		</MediaGateBox>
	);
}

/** The `Video` catalog entry. */
export const basicVideo = createComponentImplementation(api, Video);
