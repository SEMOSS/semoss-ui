import { ArrowLeft, Check, RotateCcw } from "lucide-react";
import { useTranslation } from "@semoss/i18n";
import { Alert, AlertDescription } from "@semoss/ui/alert";
import { Button } from "@semoss/ui/button";
import { Skeleton } from "@semoss/ui/skeleton";
import { Spinner } from "@semoss/ui/spinner";
import { H4, P } from "@semoss/ui/typography";
import { cn } from "@semoss/ui/utils";
import { TwinStudioActions } from "./twin-studio-actions";
import { TwinStudioStage } from "./twin-studio-stage";
import type { StudioDraft } from "./use-twin-studio";

interface OptionsProps {
	draft: StudioDraft;
	reference?: string;
	stage: "headshot" | "body";
	existing: boolean;
}

/** Compare the three options at a glance and inspect each on the larger stage. */
export function TwinStudioOptions({
	draft,
	reference,
	stage,
	existing,
}: OptionsProps) {
	const { t } = useTranslation("twinStudio");
	const { batch, saving } = draft;
	const head = stage === "headshot";
	const pending = batch.tiles.some((tile) => tile.status === "pending");
	const ready = batch.tiles.filter((tile) => tile.status === "ready").length;
	const busy = t(head ? "makingHeads" : "makingBodies");
	const aspect = head ? "aspect-square" : "aspect-2/3";
	const selected = batch.tiles.find(
		(tile) => tile.status === "ready" && tile.option === batch.pick,
	);
	const title = (variant: number) =>
		head ? t(`looks.${variant}`) : t(`outfits.${variant % 3}`);
	return (
		<>
			<TwinStudioStage
				mood={draft.mood}
				reference={reference}
				busy={pending && !draft.preview}
				image={draft.preview}
				label={
					selected
						? title(selected.variant)
						: head
							? t("generating")
							: t("headshot")
				}
			>
				{selected
					? title(selected.variant)
					: pending
						? busy
						: t("failed")}
			</TwinStudioStage>
			<div className="flex min-w-0 flex-col justify-center gap-3 px-4 py-3 @xl/studio:gap-5 @xl/studio:p-6 @3xl/studio:p-8">
				<div className="space-y-2">
					<H4>{t(head ? "chooseHead" : "chooseBody")}</H4>
					<P className="text-muted-foreground">
						{t(head ? "headHint" : "bodyHint")}
					</P>
				</div>
				<div className="grid grid-cols-3 items-start gap-2 @xl/studio:gap-3">
					{batch.tiles.map((tile) => {
						const label = title(tile.variant);
						if (tile.status === "pending")
							return (
								<div
									key={tile.variant}
									className="grid gap-2 text-center text-sm wrap-anywhere"
								>
									<Skeleton
										className={cn(
											"w-full rounded-xl",
											aspect,
										)}
									/>
									{label}
								</div>
							);
						if (tile.status === "failed")
							return (
								<div
									key={tile.variant}
									className="flex flex-col items-center gap-2 text-center text-sm"
								>
									<span
										className={cn(
											"bg-muted text-muted-foreground grid w-full place-items-center rounded-xl p-1 text-xs",
											aspect,
										)}
									>
										{t("failed")}
									</span>
									<Button
										type="button"
										variant="link"
										className="h-auto min-h-8 max-w-full px-1 whitespace-normal pointer-coarse:min-h-11"
										aria-label={`${t("retry")} · ${label}`}
										disabled={saving}
										onClick={() =>
											draft.retry(stage, tile.variant)
										}
									>
										{t("retry")}
									</Button>
								</div>
							);
						const picked = tile.option === batch.pick;
						return (
							<Button
								type="button"
								key={tile.variant}
								variant="ghost"
								disabled={saving}
								aria-pressed={picked}
								className="h-auto min-w-0 flex-col justify-start gap-2 p-0 pb-1 wrap-anywhere whitespace-normal"
								onClick={() => draft.pick(stage, tile.option)}
							>
								<span
									className={cn(
										"bg-muted relative w-full overflow-hidden rounded-xl",
										aspect,
										picked &&
											"ring-ring ring-offset-background ring-2 ring-offset-2",
									)}
								>
									<img
										className="size-full object-contain"
										alt=""
										src={tile.option.url}
									/>
									{picked && (
										<span className="bg-primary text-primary-foreground absolute end-1 top-1 grid size-6 place-items-center rounded-full">
											<Check aria-hidden />
										</span>
									)}
								</span>
								{label}
							</Button>
						);
					})}
				</div>
				<output className="text-muted-foreground flex flex-wrap items-center justify-center gap-2 text-sm pointer-coarse:min-h-11">
					{pending ? (
						<>
							<Spinner aria-hidden />
							{busy} {t("progress", { ready })}
						</>
					) : (
						<Button
							type="button"
							variant="ghost"
							className="h-auto min-h-8 max-w-full whitespace-normal pointer-coarse:min-h-11"
							disabled={saving}
							onClick={() => draft.generate(stage)}
						>
							<RotateCcw aria-hidden />
							{t(head ? "more" : "again")}
						</Button>
					)}
				</output>
				{!head && existing && (
					<P className="text-muted-foreground">{t("replace")}</P>
				)}
				{draft.saveError && (
					<Alert variant="destructive">
						<AlertDescription>{t("saveError")}</AlertDescription>
					</Alert>
				)}
				<TwinStudioActions>
					<Button
						type="button"
						variant="ghost"
						className="pointer-coarse:min-h-11"
						disabled={saving}
						onClick={draft.back}
					>
						<ArrowLeft aria-hidden className="rtl:rotate-180" />
						{t("back")}
					</Button>
					<Button
						type="button"
						className="h-auto min-h-8 flex-1 whitespace-normal pointer-coarse:min-h-11"
						disabled={!batch.pick || saving}
						onClick={() =>
							head ? draft.generate("body") : void draft.save()
						}
					>
						{saving ? (
							<>
								<Spinner aria-hidden />
								{t("saving")}
							</>
						) : (
							t(head ? "dress" : "save")
						)}
					</Button>
				</TwinStudioActions>
			</div>
		</>
	);
}
