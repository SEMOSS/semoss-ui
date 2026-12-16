import { ImageOff, RefreshCw, RotateCcw } from "lucide-react";
import { useId, useRef, useState } from "react";
import { useTranslation } from "@semoss/i18n";
import { Alert, AlertAction, AlertDescription } from "@semoss/ui/alert";
import { Button } from "@semoss/ui/button";
import { Skeleton } from "@semoss/ui/skeleton";
import { Spinner } from "@semoss/ui/spinner";
import { H4, P } from "@semoss/ui/typography";
import { cn } from "@semoss/ui/utils";
import { TwinStudioActions } from "./twin-studio-actions";
import { TwinStudioStage } from "./twin-studio-stage";
import { useTwinScenes } from "./use-twin-scenes";

interface GalleryProps {
	canGenerate: boolean;
	onNew: () => void;
	onClose: () => void;
}

/** Keep the selected picture and its thumbnail visible while a replacement is being drawn. */
export function TwinStudioGallery({
	canGenerate,
	onNew,
	onClose,
}: GalleryProps) {
	const { t } = useTranslation("twinStudio");
	const {
		studio,
		error,
		reconnecting,
		retrying,
		retry,
		regenerating,
		regenerate,
		reload,
	} = useTwinScenes();
	const [selected, setSelected] = useState(1);
	const selectedTile = useRef<HTMLButtonElement>(null);
	const hint = useId();
	const gallery = studio
		? [
				{ label: t("headshot"), image: studio.headshot },
				{ label: t("body"), image: studio.body },
				...studio.scenes.map((scene, index) => ({
					label: t(`moments.${index}`),
					image: scene.status === "failed" ? undefined : scene.image,
				})),
			]
		: [];
	const shown = gallery[selected]?.image ? gallery[selected] : gallery[1];
	const sceneIndex = selected - 2;
	const current = studio?.scenes[sceneIndex];
	const starting = retrying || regenerating !== undefined;
	const redrawing =
		regenerating === sceneIndex ||
		(current?.status === "pending" && !!current.image);
	const canRegenerate =
		canGenerate &&
		studio?.supportsRedraw &&
		current?.status === "ready" &&
		!redrawing;
	const pending = studio?.scenes.some((scene) => scene.status === "pending");
	const failed = studio?.scenes.some((scene) => scene.status === "failed");
	const loading = studio === undefined && !error;
	return (
		<>
			{studio ? (
				<TwinStudioStage
					image={shown.image}
					label={shown.label}
					mood={studio.mood}
				/>
			) : (
				<div className="bg-muted grid place-items-center p-6">
					{loading && (
						<output className="flex items-center gap-2">
							<Spinner aria-hidden />
							{t("loading")}
						</output>
					)}
				</div>
			)}
			<div className="flex min-w-0 flex-col justify-center gap-3 px-4 py-3 @xl/studio:gap-5 @xl/studio:p-6 @3xl/studio:p-8">
				{studio && (
					<>
						<div className="space-y-2">
							<H4>{t("gallery")}</H4>
							<P className="text-muted-foreground">
								{t("galleryHint")}
							</P>
						</div>
						<div className="grid grid-cols-2 gap-2">
							{gallery
								.slice(0, 2)
								.map(({ image, label }, index) => (
									<Button
										type="button"
										key={label}
										variant="outline"
										className="aria-pressed:bg-accent h-auto min-h-14 flex-wrap gap-2 p-2 whitespace-normal"
										aria-pressed={selected === index}
										onClick={() => setSelected(index)}
									>
										<img
											className="size-9 rounded-md object-contain @3xl/studio:size-12"
											src={image}
											alt=""
										/>
										{label}
									</Button>
								))}
						</div>
						<div className="grid grid-cols-3 items-start gap-3">
							{studio.scenes.map((scene, index) => {
								const { image, label } = gallery[index + 2];
								return image ? (
									<Button
										key={label}
										ref={
											selected === index + 2
												? selectedTile
												: undefined
										}
										type="button"
										variant="ghost"
										className="h-auto min-w-0 flex-col gap-2 p-0 pb-1 wrap-anywhere whitespace-normal"
										aria-pressed={selected === index + 2}
										onClick={() => setSelected(index + 2)}
									>
										<img
											className={cn(
												"bg-muted aspect-video w-full rounded-lg object-contain",
												selected === index + 2 &&
													"ring-ring ring-offset-background ring-2 ring-offset-2",
											)}
											src={image}
											alt=""
										/>
										{label}
									</Button>
								) : (
									<div
										key={label}
										className="text-muted-foreground grid min-w-0 gap-2 text-center text-sm wrap-anywhere"
									>
										{scene.status === "pending" ? (
											<Skeleton className="aspect-video w-full rounded-lg" />
										) : (
											<span
												className="bg-muted grid aspect-video w-full place-items-center rounded-lg"
												title={t("failed")}
											>
												<ImageOff
													aria-hidden
													className="size-5"
												/>
												<span className="sr-only">
													{t("failed")}
												</span>
											</span>
										)}
										{label}
									</div>
								);
							})}
						</div>
						{!reconnecting && (canRegenerate || redrawing) && (
							<div className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1">
								{redrawing ? (
									<output className="text-muted-foreground flex items-center gap-2 text-sm pointer-coarse:min-h-11">
										<Spinner
											aria-hidden
											className="shrink-0"
										/>
										{t("regenerating", {
											scene: shown.label,
										})}
									</output>
								) : (
									<Button
										type="button"
										variant="outline"
										size="sm"
										className="h-auto min-h-8 max-w-full whitespace-normal pointer-coarse:min-h-11"
										disabled={starting}
										aria-describedby={hint}
										onClick={() => {
											// The action disappears while the scene is pending.
											selectedTile.current?.focus();
											void regenerate(sceneIndex);
										}}
									>
										<RefreshCw aria-hidden />
										{t("regenerate", {
											scene: shown.label,
										})}
									</Button>
								)}
								<span
									id={hint}
									className="text-muted-foreground text-sm"
								>
									{t("regenerateHint")}
								</span>
							</div>
						)}
						<output className="text-muted-foreground flex items-start gap-2 text-sm empty:hidden">
							{current?.status === "ready" &&
								current.redrawFailed &&
								!redrawing &&
								error !== "regenerateError" &&
								t("redrawFailed")}
						</output>
						<output className="text-muted-foreground flex items-start gap-2 text-sm empty:hidden">
							{pending && (reconnecting || !redrawing) && (
								<>
									<Spinner
										aria-hidden
										className="mt-0.5 shrink-0"
									/>
									{t(
										reconnecting
											? "reconnecting"
											: "makingScenes",
									)}
								</>
							)}
						</output>
						{canGenerate && failed && (
							<Button
								type="button"
								variant="outline"
								className="h-auto min-h-8 whitespace-normal pointer-coarse:min-h-11"
								onClick={() => void retry()}
								disabled={starting}
							>
								{retrying ? (
									<Spinner aria-hidden />
								) : (
									<RotateCcw aria-hidden />
								)}
								{t(retrying ? "retrying" : "retryScenes")}
							</Button>
						)}
					</>
				)}
				{(error || studio === null) && (
					<Alert variant="destructive">
						<AlertDescription>
							{t(error ?? "loadError")}
						</AlertDescription>
						{(error === "loadError" || studio === null) && (
							<AlertAction>
								<Button
									type="button"
									variant="outline"
									size="sm"
									onClick={reload}
								>
									{t("retry")}
								</Button>
							</AlertAction>
						)}
					</Alert>
				)}
				{!canGenerate && (
					<P className="text-muted-foreground">{t("disabled")}</P>
				)}
				<TwinStudioActions>
					{canGenerate && !loading && (
						<Button
							type="button"
							variant="outline"
							className="h-auto min-h-8 whitespace-normal pointer-coarse:min-h-11"
							onClick={onNew}
						>
							{t("new")}
						</Button>
					)}
					<Button
						type="button"
						className="pointer-coarse:min-h-11"
						onClick={onClose}
					>
						{t("done")}
					</Button>
				</TwinStudioActions>
			</div>
		</>
	);
}
