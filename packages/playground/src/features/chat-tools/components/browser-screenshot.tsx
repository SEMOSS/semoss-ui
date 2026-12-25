import { useEffect, useState } from "react";
import { useTranslation } from "@semoss/i18n";
import {
	Dialog,
	DialogContent,
	DialogHeader,
	DialogTitle,
	DialogTrigger,
} from "@semoss/ui/next";
import type { RoomStore } from "@/stores/room/room.store";
import { readToolResponseDetail } from "../tools/tool-response-detail";

function screenshotPath(response: string) {
	try {
		const result = JSON.parse(readToolResponseDetail(response));
		const path = result?.screenshot?.path;
		if (
			typeof path === "string" &&
			/^\/screenshots\/[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}\.jpg$/.test(
				path,
			)
		)
			return path;
		return result?.screenshotUnavailable === true ? null : undefined;
	} catch {
		return undefined;
	}
}

/** Resolve a saved browser viewport in the current room without attaching bytes to the conversation. */
export function BrowserScreenshot({
	room,
	response,
}: {
	room: RoomStore;
	response: string;
}) {
	const { t } = useTranslation("chatTools");
	const path = screenshotPath(response);
	const [preview, setPreview] = useState<{
		path: string;
		src: string | null;
	}>();
	useEffect(() => {
		if (!path) return;
		let active = true;
		void room
			.runRoomPixel<[string]>(
				`GetInsightAssetsBase64(filePath=[${JSON.stringify(path)}]);`,
				false,
				false,
			)
			.then(({ pixelReturn }) => {
				const data = pixelReturn[0]?.output;
				if (active)
					setPreview({
						path,
						src:
							typeof data === "string" &&
							data.startsWith("/9j/") &&
							data.length <= 2666668
								? `data:image/jpeg;base64,${data}`
								: null,
					});
			})
			.catch(() => {
				if (active) setPreview({ path, src: null });
			});
		return () => {
			active = false;
		};
	}, [room, path]);
	if (path === undefined) return null;
	const src = preview?.path === path ? preview?.src : undefined;
	if (!path || !src)
		return (
			<p className="text-muted-foreground px-3 pb-2 text-xs">
				{!path || src === null
					? t("browserScreenshot.unavailable")
					: t("browserScreenshot.loading")}
			</p>
		);
	return (
		<Dialog>
			<DialogTrigger asChild>
				<button
					type="button"
					className="mx-3 mb-2 block max-w-64 cursor-zoom-in overflow-hidden rounded-md border"
					aria-label={t("browserScreenshot.open")}
				>
					<img
						className="max-h-40 w-full object-contain"
						src={src}
						alt={t("browserScreenshot.title")}
						onError={() => setPreview({ path, src: null })}
					/>
				</button>
			</DialogTrigger>
			<DialogContent
				aria-describedby={undefined}
				className="sm:max-w-5xl"
			>
				<DialogHeader>
					<DialogTitle>{t("browserScreenshot.title")}</DialogTitle>
				</DialogHeader>
				<img
					className="max-h-[70vh] w-full object-contain"
					src={src}
					alt={t("browserScreenshot.title")}
				/>
				<a
					className="text-sm underline"
					href={src}
					download={path.split("/").pop()}
				>
					{t("browserScreenshot.download")}
				</a>
			</DialogContent>
		</Dialog>
	);
}
