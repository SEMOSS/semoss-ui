import { createComponentImplementation } from "@a2ui/react";
import { AudioPlayerApi } from "@a2ui/web_core/v1_0";
import { useState } from "react";
import { useTranslation } from "@semoss/i18n";
import { Muted } from "@semoss/ui/typography";
import { toDisplayText } from "@semoss/utility/text";
import type { A2uiComponentProps } from "../catalog/catalog-types";
import { MediaGateBox } from "../media/media-gate";
import { classifyMediaUrl } from "../media/media-policy";

const api = AudioPlayerApi;

function AudioPlayer({ props }: A2uiComponentProps<typeof api>) {
	const { t } = useTranslation("a2ui");
	const [failed, setFailed] = useState(false);
	const source = classifyMediaUrl(props.url, "audio");
	const description = toDisplayText(props.description);

	return (
		<MediaGateBox source={source}>
			{failed || source.kind === "blocked" ? (
				<Muted>{t("mediaFailed")}</Muted>
			) : (
				<div className="flex min-w-0 flex-col gap-1.5">
					{description && (
						<Muted className="wrap-anywhere">{description}</Muted>
					)}
					{/* biome-ignore lint/a11y/useMediaCaption: the agent supplies no caption track */}
					<audio
						src={source.url}
						controls
						preload="none"
						crossOrigin="anonymous"
						onError={() => setFailed(true)}
						className="w-full"
					/>
				</div>
			)}
		</MediaGateBox>
	);
}

/** The `AudioPlayer` catalog entry. */
export const basicAudioPlayer = createComponentImplementation(api, AudioPlayer);
