import { ImageOff, RotateCcw } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "@semoss/i18n";
import {
	Alert,
	AlertDescription,
	Button,
	cn,
	H3,
	Skeleton,
	Spinner,
} from "@semoss/ui/next";
import { TwinStudioActions } from "./twin-studio-actions";
import { TwinStudioStage } from "./twin-studio-stage";
import { useTwinScenes } from "./use-twin-scenes";

interface GalleryProps {
	canGenerate: boolean;
	onNew: () => void;
	onClose: () => void;
}

/** Open on the full-body reveal. Background images fill their own slots without changing the current view. */
export function TwinStudioGallery({
	canGenerate,
	onNew,
	onClose,
}: GalleryProps) {
	const { t } = useTranslation("twinStudio");
	const { studio, error, retrying, retry, reload } = useTwinScenes();
	const [selected, setSelected] = useState(1);
	const gallery = studio
		? [
				{ label: t("headshot"), image: studio.headshot },
				{ label: t("body"), image: studio.body },
				...studio.scenes.map((scene, index) => ({
					label: t(`moments.${index}`),
					image: scene.status === "ready" ? scene.image : undefined,
				})),
			]
		: [];
	const shown = gallery[selected]?.image ? gallery[selected] : gallery[1];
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
							<H3 className="font-display text-2xl font-medium tracking-tight @xl/studio:text-3xl">
								{t("gallery")}
							</H3>
							<p className="text-muted-foreground text-sm">
								{t("galleryHint")}
							</p>
						</div>
						<div className="grid grid-cols-2 gap-2">
							{gallery
								.slice(0, 2)
								.map(({ image, label }, index) => (
									<Button
										type="button"
										key={label}
										variant="outline"
										className="aria-pressed:border-primary aria-pressed:bg-primary/5 h-auto min-h-14 flex-wrap gap-2 p-2 whitespace-normal"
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
								const label = gallery[index + 2].label;
								return scene.status === "ready" ? (
									<Button
										key={label}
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
													"ring-primary ring-offset-background ring-2 ring-offset-2",
											)}
											src={scene.image}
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
						<output className="text-muted-foreground flex items-start gap-2 text-sm empty:hidden">
							{pending && (
								<>
									<Spinner
										aria-hidden
										className="mt-0.5 shrink-0"
									/>
									{t("makingScenes")}
								</>
							)}
						</output>
						{canGenerate && failed && (
							<Button
								type="button"
								variant="outline"
								className="h-auto min-h-11 whitespace-normal"
								onClick={() => void retry()}
								disabled={retrying}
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
							{error !== "retryError" && (
								<Button
									type="button"
									variant="outline"
									onClick={reload}
								>
									{t("retry")}
								</Button>
							)}
						</AlertDescription>
					</Alert>
				)}
				{!canGenerate && (
					<p className="text-muted-foreground text-sm">
						{t("disabled")}
					</p>
				)}
				<TwinStudioActions>
					{canGenerate && !loading && (
						<Button
							type="button"
							variant="outline"
							className="h-auto min-h-11 whitespace-normal"
							onClick={onNew}
						>
							{t("new")}
						</Button>
					)}
					<Button
						type="button"
						className="min-h-11"
						onClick={onClose}
					>
						{t("done")}
					</Button>
				</TwinStudioActions>
			</div>
		</>
	);
}
